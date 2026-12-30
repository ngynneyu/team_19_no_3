<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../common/upload.php';
require_once __DIR__ . '/../model/profile.php';

function validate_profile_name(mixed $value): string
{
    if (!is_string($value) || !mb_check_encoding($value, 'UTF-8')) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['name' => 'Hãy nhập tên hiển thị hợp lệ.']);
    }
    $name = trim($value);
    if ($name === '' || mb_strlen($name, 'UTF-8') > 50) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['name' => 'Tên hiển thị phải từ 1 đến 50 ký tự.']);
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

function profile_allowed_input(array $input): array
{
    return [
        'name' => validate_profile_name($input['name'] ?? null),
        'remove_avatar' => in_array($input['remove_avatar'] ?? null, [true, 1, '1', 'true'], true),
    ];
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
            $user = $this->model->findById((int) $auth['id']);
            if ($user === null) {
                throw new ApiException(401, 'Vui lòng đăng nhập lại.');
            }
            json_response(true, 'OK', [
                'name' => (string) $user['name'],
                'avatar_url' => format_user_avatar_url($user['avatar'] ?? null),
                'session_marker' => (string) $_SESSION['session_marker'],
            ]);
        }

        require_csrf_token();
        [$input, $file] = $this->readRequestData();
        require_profile_session_marker($input);
        $allowed = profile_allowed_input($input);
        $name = $allowed['name'];
        $newAvatarFilename = '';
        $removeAvatar = $allowed['remove_avatar'];
        $hasFile = profile_upload_has_file($file);
        if ($hasFile && $removeAvatar) {
            throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['avatar' => 'Chỉ chọn ảnh mới hoặc yêu cầu xóa ảnh.']);
        }

        if ($hasFile) {
            $validated = validate_avatar_upload($file);
        } else {
            $validated = null;
        }
        try {
            $this->model->beginTransaction();
            $old = $this->model->findByIdForUpdate((int) $auth['id']);
            if ($old === null || (int) $old['status'] !== 1) {
                throw new ApiException(401, 'Vui lòng đăng nhập lại.');
            }
            $oldAvatar = (string) ($old['avatar'] ?? '');
            $newAvatar = $removeAvatar ? '' : $oldAvatar;
            if ($validated !== null) {
                $newAvatarFilename = commit_avatar_from_validated($validated);
                $newAvatar = $newAvatarFilename;
            }
            $this->model->updateProfile((int) $auth['id'], $name, $newAvatar);
            $this->model->commit();
        } catch (Throwable $error) {
            $this->model->rollBack();
            if ($newAvatarFilename !== '') {
                delete_avatar_file($newAvatarFilename);
            }
            throw $error;
        }

        $_SESSION['user']['name'] = $name;
        $_SESSION['user']['avatar'] = $newAvatar;
        $_SESSION['user']['avatar_url'] = format_user_avatar_url($newAvatar);
        if ($oldAvatar !== '' && $oldAvatar !== $newAvatar
            && !$this->model->isAvatarReferencedByAnotherUser($oldAvatar, (int) $auth['id'])) {
            delete_avatar_file($oldAvatar);
        }
        json_response(true, 'Đã cập nhật hồ sơ.', [
            'name' => $name,
            'avatar_url' => format_user_avatar_url($newAvatar),
            'session_marker' => (string) $_SESSION['session_marker'],
        ]);
    }

    private function readRequestData(): array
    {
        $contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
        if ($contentType === 'application/json') {
            return [read_json_body(), null];
        }
        if ($contentType === 'multipart/form-data' && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0 && $_POST === [] && $_FILES === []) {
            throw avatar_too_large_error();
        }
        $file = isset($_FILES['avatar']) && is_array($_FILES['avatar']) ? $_FILES['avatar'] : null;
        return [$_POST, $file];
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    $db = db();
    (new ProfileController(new ProfileModel($db), $db))->handle();
}
