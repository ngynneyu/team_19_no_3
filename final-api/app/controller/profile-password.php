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
    if (!is_string($current) || !password_verify($current, $currentHash)) {
        $errors['current_password'] = 'Mật khẩu hiện tại không đúng.';
    }
    if (!is_string($password) || !mb_check_encoding($password, 'UTF-8') || str_contains($password, "\0")) {
        $errors['new_password'] = 'Hãy nhập mật khẩu mới hợp lệ.';
    } else {
        $length = mb_strlen($password, 'UTF-8');
        if ($length < 8 || $length > 32 || preg_match('/[A-Za-z]/', $password) !== 1 || preg_match('/[0-9]/', $password) !== 1) {
            $errors['new_password'] = 'Mật khẩu mới phải có 8–32 ký tự, gồm chữ và số.';
        }
    }
    if (!is_string($confirm) || !is_string($password) || !hash_equals($password, $confirm)) {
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
        $user = $this->model->findById((int) $auth['id']);
        if ($user === null || (int) $user['status'] !== 1) {
            throw new ApiException(401, 'Vui lòng đăng nhập lại.');
        }
        $password = validate_profile_password($input, (string) $user['password']);
        $this->model->beginTransaction();
        try {
            $version = $this->model->updatePassword((int) $auth['id'], password_hash($password, PASSWORD_DEFAULT));
            $this->model->commit();
        } catch (Throwable $error) {
            $this->model->rollBack();
            throw $error;
        }
        if (!session_regenerate_id(true)) {
            error_log('[profile-password] Password changed but session ID regeneration failed; current session version was refreshed.');
        }
        $_SESSION['user']['session_version'] = $version;
        json_response(true, 'Đã đổi mật khẩu. Phiên hiện tại vẫn hoạt động.', [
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
