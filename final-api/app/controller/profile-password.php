<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/profile.php';

function validate_profile_password(array $input, string $currentHash): string
{
    $current = $input['current_password'] ?? null;
    $password = $input['new_password'] ?? null;
    $confirm = $input['password_confirm'] ?? null;
    $errors = [];
    if (!is_string($current) || $current === '') {
        $errors['current_password'] = 'Hãy nhập mật khẩu hiện tại.';
    } elseif (str_contains($current, "\0") || !password_verify($current, $currentHash)) {
        $errors['current_password'] = 'Mật khẩu hiện tại không đúng.';
    }

    if (!is_string($password) || $password === '' || !mb_check_encoding($password, 'UTF-8') || str_contains($password, "\0")) {
        $errors['new_password'] = 'Hãy nhập mật khẩu mới.';
    } else {
        $length = mb_strlen($password, 'UTF-8');
        if ($length < 8 || $length > 32) {
            $errors['new_password'] = 'Mật khẩu từ 8 đến 32 ký tự.';
        } elseif (preg_match('/\p{L}/u', $password) !== 1 || preg_match('/\p{Nd}/u', $password) !== 1) {
            $errors['new_password'] = 'Mật khẩu phải có cả chữ và số.';
        } elseif (!isset($errors['current_password']) && password_verify($password, $currentHash)) {
            $errors['new_password'] = 'Mật khẩu mới phải khác mật khẩu hiện tại.';
        }
    }

    if (!is_string($confirm) || $confirm === '') {
        $errors['password_confirm'] = 'Hãy nhập lại mật khẩu mới.';
    } elseif (!is_string($password) || !hash_equals($password, $confirm)) {
        $errors['password_confirm'] = 'Mật khẩu nhập lại không khớp.';
    }
    if ($errors !== []) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', $errors);
    }
    return $password;
}

class ProfilePasswordController
{
    public function __construct(private ProfileModel $model, private PDO $db)
    {
    }

    public function handle(): void
    {
        require_method(['POST']);
        $auth = require_user_auth($this->db);
        require_csrf_token();
        $input = read_json_body();
        require_profile_session_marker($input);
        $this->model->beginTransaction();
        $commitStarted = false;
        try {
            $user = require_locked_profile($this->model, $auth);
            $password = validate_profile_password($input, (string) $user['password']);
            // No5 limits characters. A 32-character UTF-8 password can exceed bcrypt's byte limit.
            $passwordHash = password_hash($password, PASSWORD_ARGON2ID);
            $version = $this->model->updatePassword((int) $auth['id'], $passwordHash);
            $commitStarted = true;
            $this->model->commit();
        } catch (Throwable $error) {
            try {
                $this->model->rollBack();
            } catch (Throwable $rollbackError) {
                error_log('Password rollback failed: ' . get_class($rollbackError));
            }
            if ($commitStarted) {
                error_log('Password commit outcome unknown: ' . (string) $error);
                throw new ApiException(500, 'Chưa xác nhận được kết quả đổi mật khẩu. Vui lòng đăng nhập lại để kiểm tra.', [
                    'reason' => 'password_commit_unknown',
                ]);
            }
            throw $error;
        }
        if (!session_regenerate_id(true)) {
            // Never carry the new version over to the old session ID.
            destroy_app_session();
            throw new ApiException(403, 'Đã đổi mật khẩu. Vui lòng đăng nhập lại.', ['reason' => 'session_required']);
        }
        $_SESSION['user']['session_version'] = $version;
        json_response(true, 'Đã đổi mật khẩu.', [
            'session_version' => $version,
            'session_marker' => (string) $_SESSION['session_marker'],
        ]);
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    $db = db();
    (new ProfilePasswordController(new ProfileModel($db), $db))->handle();
}
