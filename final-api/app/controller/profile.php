<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../common/profile-avatar.php';

function validate_profile_name(mixed $value): string
{
    $name = is_string($value) && mb_check_encoding($value, 'UTF-8')
        ? preg_replace('/^[\s\p{C}]+|[\s\p{C}]+$/u', '', $value) : '';
    if ($name === '' || $name === null) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['name' => 'Hãy nhập tên hiển thị.']);
    }
    if (mb_strlen($name, 'UTF-8') > 50) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['name' => 'Không nhập quá 50 ký tự.']);
    }
    return $name;
}

function require_profile_session_marker(array $input): void
{
    $submitted = $input['session_marker'] ?? null;
    $expected = $_SESSION['session_marker'] ?? null;
    if (!is_string($submitted) || !is_string($expected) || $expected === '' || !hash_equals($expected, $submitted)) {
        throw new ApiException(409, 'Phiên làm việc đã thay đổi. Vui lòng tải lại trang.', ['reason' => 'session_changed']);
    }
}

function require_locked_profile(ProfileModel $model, array $auth): array
{
    $user = $model->lockActiveUser((int) $auth['id'], (int) $auth['session_version']);
    if ($user === null) {
        destroy_app_session();
        throw new ApiException(403, 'Vui lòng đăng nhập lại.', ['reason' => 'session_required']);
    }
    return $user;
}

function profile_upload_has_file(?array $file): bool
{
    if ($file === null) {
        return false;
    }
    if (!isset($file['error'], $file['tmp_name'], $file['name'])
        || !is_int($file['error']) || !is_string($file['tmp_name']) || !is_string($file['name'])) {
        throw avatar_invalid_type_error();
    }
    return $file['error'] !== UPLOAD_ERR_NO_FILE;
}

function profile_conflict_error(): ApiException
{
    return new ApiException(409, 'Hồ sơ đã được cập nhật ở nơi khác. Vui lòng tải lại hồ sơ.', [
        'reason' => 'profile_conflict',
    ]);
}

// Browsers serialize CR and LF as CRLF in multipart text fields. Restore
// the exact snapshot before counting characters or comparing with the locked row.
function restore_profile_name(array $input): array
{
    if (!array_key_exists('original_name_json', $input)) {
        return $input;
    }
    $encoded = $input['original_name_json'];
    $original = is_string($encoded) ? json_decode($encoded, true) : null;
    $wire = $input['original_name'] ?? null;
    if (!is_string($original) || preg_replace('/\r\n|\r|\n/', "\r\n", $original) !== $wire) {
        throw profile_conflict_error();
    }
    if (($input['name'] ?? null) === $wire) {
        $input['name'] = $original;
    }
    $input['original_name'] = $original;
    return $input;
}

// Compare the fields the form actually edits against the locked row.
// An avatar-only save must not undo a rename from another tab.
function resolve_profile_update(array $input, string $name, array $row, bool $uploading): string
{
    $current = (string) $row['name'];
    $original = $input['original_name'] ?? $current;
    $avatarChanged = $uploading && array_key_exists('original_avatar_url', $input)
        && $input['original_avatar_url'] !== (format_user_avatar_url($row['avatar']) ?? '');
    if (!is_string($original) || $avatarChanged || ($original !== $current && $input['name'] !== $original && $name !== $current)) {
        throw profile_conflict_error();
    }
    if ($input['name'] === $original) {
        // Preserve the exact stored spelling, including legacy No3 spacing.
        // A concurrent rename may have changed the row since the form was opened.
        if ($current !== $original) {
            validate_profile_name($current);
        }
        return $current;
    }
    return $name;
}

// Multiple tabs can lose responses independently within one login.
const PROFILE_SAVE_LIMIT = 10;
const PROFILE_SAVE_TTL = 1800;

function profile_save_history(int $now): array
{
    $history = $_SESSION['profile_saves'] ?? [];
    // Upgrade the single receipt of an already active session once.
    if (isset($_SESSION['profile_save']['id'])) {
        $legacy = $_SESSION['profile_save'];
        $history['save:' . $legacy['id']] = $legacy + ['expires' => $now + PROFILE_SAVE_TTL];
        unset($_SESSION['profile_save']);
    }
    return $_SESSION['profile_saves'] = array_filter($history,
        static fn(array $entry): bool => $entry['expires'] > $now);
}

function remember_profile_save(array $receipt, int $now): void
{
    $history = profile_save_history($now);
    $key = 'save:' . $receipt['id'];
    unset($history[$key]);
    $receipt['expires'] = $now + PROFILE_SAVE_TTL;
    $history[$key] = $receipt;
    $_SESSION['profile_saves'] = array_slice($history, -PROFILE_SAVE_LIMIT, null, true);
}

function find_profile_save(mixed $id, int $now): ?array
{
    return is_string($id) ? (profile_save_history($now)['save:' . $id] ?? null) : null;
}

// A second login can change the row without changing the first login's receipt.
function profile_save_status(array $profile, mixed $saveId, ?array $receipt): array
{
    $status = ['save_confirmed' => false];
    if (!is_string($saveId) || $saveId !== ($receipt['id'] ?? null)) {
        return $status;
    }
    if ($receipt['failed']) {
        $status['avatar_cleanup_failed'] = true;
    } elseif ($receipt['queued'] !== null && is_file(profile_cleanup_marker($receipt['queued']))) {
        $status['avatar_cleanup_pending'] = true;
    }
    // A receipt from an older deployment lacks the values needed for comparison.
    if (isset($receipt['name']) && array_key_exists('avatar_url', $receipt)) {
        if ($receipt['name'] === $profile['name'] && $receipt['avatar_url'] === $profile['avatar_url']) {
            $status['save_confirmed'] = true;
        } else {
            $status['save_superseded'] = true;
        }
    }
    return $status;
}

function abort_profile_update(
    ProfileModel $model,
    string $newAvatarFilename,
    Throwable $error,
    ?string $oldAvatarAtCommit = null
): never
{
    $defer = $oldAvatarAtCommit !== null;
    try {
        $model->rollBack();
    } catch (Throwable $rollbackError) {
        error_log('Profile rollback failed: ' . get_class($rollbackError));
        $defer = true;
    }
    if ($newAvatarFilename !== '') {
        // A rollback can be a no-op after COMMIT. Only a later request can
        // determine which file is unused, including across shared avatars.
        if ($defer) {
            queue_profile_avatar_cleanup($newAvatarFilename);
            queue_profile_avatar_cleanup($oldAvatarAtCommit ?? '');
        } else {
            cleanup_profile_avatar($model, $newAvatarFilename);
        }
    }
    throw $error;
}

class ProfileController
{
    public function __construct(private ProfileModel $model, private PDO $db)
    {
    }

    public function handle(): void
    {
        $method = require_method(['GET', 'POST']);
        $auth = require_user_auth($this->db);
        if ($method === 'GET') {
            require_profile_session_marker($_GET);
            retry_profile_avatar_cleanup($this->model);
            // require_user_auth just refreshed these fields from the active user's row.
            $result = [
                'email' => $auth['email'],
                'name' => $auth['name'],
                'avatar_url' => $auth['avatar_url'],
                'session_marker' => (string) $_SESSION['session_marker'],
            ];
            if (isset($_GET['profile_check'])) {
                $result['session_checked'] = is_string($_GET['profile_check'])
                    && $_GET['profile_check'] === ($_SESSION['profile_check'] ?? null);
            }
            if (isset($_GET['save_id'])) {
                $saveId = $_GET['save_id'];
                $result += profile_save_status($result, $saveId, find_profile_save($saveId, time()));
            }
            $message = ($result['save_confirmed'] ?? false) ? 'Đã cập nhật hồ sơ.' : 'OK';
            json_response(true, $message, $result);
        }

        require_csrf_token();
        [$input, $file] = read_avatar_request();
        require_profile_session_marker($input);
        $input = restore_profile_name($input);
        $name = validate_profile_name($input['name'] ?? null);
        // JSON values and text parts are not uploads. Only an empty field means "keep".
        if (isset($input['avatar']) && $input['avatar'] !== '') {
            throw avatar_invalid_type_error();
        }
        $validated = profile_upload_has_file($file) ? validate_avatar_upload($file) : null;
        retry_profile_avatar_cleanup($this->model);
        $newAvatarFilename = '';
        $oldAvatarAtCommit = null;
        $this->model->beginTransaction();
        try {
            $old = require_locked_profile($this->model, $auth);
            $name = resolve_profile_update($input, $name, $old, $validated !== null);
            $oldAvatar = (string) $old['avatar'];
            $newAvatar = $oldAvatar;
            if ($validated !== null) {
                $newAvatarFilename = commit_avatar_from_validated($validated);
                $newAvatar = $newAvatarFilename;
            }
            $this->model->updateProfile((int) $auth['id'], $name, $newAvatar);
            $oldAvatarAtCommit = $oldAvatar;
            $this->model->commit();
        } catch (Throwable $error) {
            if ($oldAvatarAtCommit !== null) {
                // Keep the original failure server-side. The client must verify before retrying.
                error_log((string) $error);
                $error = new ApiException(500, 'Chưa xác nhận được kết quả lưu. Vui lòng tải lại hồ sơ để kiểm tra.', [
                    'reason' => 'profile_commit_unknown',
                ]);
            }
            abort_profile_update($this->model, $newAvatarFilename, $error, $oldAvatarAtCommit);
        }

        $_SESSION['user']['name'] = $name;
        $_SESSION['user']['avatar'] = $newAvatar;
        $_SESSION['user']['avatar_url'] = format_user_avatar_url($newAvatar);
        $result = [
            'name' => $name,
            'avatar_url' => $_SESSION['user']['avatar_url'],
            'session_marker' => (string) $_SESSION['session_marker'],
        ];
        if ($oldAvatar !== $newAvatar) {
            $cleanup = cleanup_profile_avatar($this->model, $oldAvatar);
            if ($cleanup === ProfileAvatarCleanup::Queued) {
                $result['avatar_cleanup_pending'] = true;
            } elseif ($cleanup === ProfileAvatarCleanup::Failed) {
                $result['avatar_cleanup_failed'] = true;
            }
        }
        $saveId = $input['save_id'] ?? null;
        if (is_string($saveId) && preg_match('/^[a-zA-Z0-9-]{1,64}$/D', $saveId)) {
            remember_profile_save([
                'id' => $saveId,
                'name' => $result['name'],
                'avatar_url' => $result['avatar_url'],
                'failed' => isset($result['avatar_cleanup_failed']),
                'queued' => isset($result['avatar_cleanup_pending']) ? $oldAvatar : null,
            ], time());
        }
        json_response(true, 'Đã cập nhật hồ sơ.', $result);
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    $db = db();
    (new ProfileController(new ProfileModel($db), $db))->handle();
}
