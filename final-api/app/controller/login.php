<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../model/auth.php';

class LoginController
{
    private AuthModel $model;

    public function __construct(AuthModel $model)
    {
        $this->model = $model;
    }

    public function login(array $input): void
    {
        [$identifier, $password] = $this->validateLoginInput($input);

        // Step 1: Always check users table first by email.
        $user = $this->model->findUserByEmail($identifier);
        if ($user !== null) {
            // Step 2: Verify password before inspecting user account status.
            if (!password_verify($password, (string) $user['password'])) {
                throw new ApiException(401, 'Tài khoản hoặc mật khẩu không đúng.');
            }

            $status = (int) $user['status'];
            if ($status === 0) {
                throw new ApiException(403, 'Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email.');
            }
            if ($status === 2) {
                throw new ApiException(403, 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.');
            }
            if ($status !== 1) {
                throw new ApiException(401, 'Tài khoản hoặc mật khẩu không đúng.');
            }

            $nowDb = date('Y-m-d H:i:s');
            $nowDisplay = date('Y-m-d H:i', strtotime($nowDb));
            $this->model->updateUserLastLogin((int) $user['id'], $nowDb);

            $sessionData = login_user_session($user, $nowDisplay);
            json_response(true, 'OK', $sessionData, 200);
        }

        // Step 3: Check active admins by login_id only when no matching user exists.
        $admin = $this->model->findActiveAdminByLoginId($identifier);
        if ($admin === null || !password_verify($password, (string) $admin['password'])) {
            throw new ApiException(401, 'Tài khoản hoặc mật khẩu không đúng.');
        }

        $nowDisplay = date('Y-m-d H:i');
        $sessionData = login_admin_session($admin, $nowDisplay);
        json_response(true, 'OK', $sessionData, 200);
    }

    /**
     * @return array{0: string, 1: string}
     */
    private function validateLoginInput(array $input): array
    {
        $errors = [];

        $rawIdentifier = $input['identifier'] ?? null;
        $identifier = '';
        if (!is_string($rawIdentifier) || !mb_check_encoding($rawIdentifier, 'UTF-8')) {
            $errors['identifier'] = 'Vui lòng nhập email hoặc tên đăng nhập.';
        } else {
            $identifier = trim($rawIdentifier);
            $len = mb_strlen($identifier, 'UTF-8');
            if ($len === 0) {
                $errors['identifier'] = 'Vui lòng nhập email hoặc tên đăng nhập.';
            } elseif ($len < 4) {
                $errors['identifier'] = 'Nhập ít nhất 4 ký tự.';
            } elseif ($len > 100) {
                $errors['identifier'] = 'Không được vượt quá 100 ký tự.';
            }
        }

        $rawPassword = $input['password'] ?? null;
        $password = '';
        if (!is_string($rawPassword)) {
            $errors['password'] = 'Vui lòng nhập mật khẩu.';
        } else {
            $password = $rawPassword;
            $passLen = mb_strlen($password, 'UTF-8');
            if ($passLen === 0) {
                $errors['password'] = 'Vui lòng nhập mật khẩu.';
            } elseif ($passLen < 6) {
                $errors['password'] = 'Mật khẩu phải có ít nhất 6 ký tự.';
            } elseif ($passLen > 255) {
                $errors['password'] = 'Mật khẩu không được vượt quá 255 ký tự.';
            }
        }

        if ($errors !== []) {
            throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', $errors);
        }

        return [$identifier, $password];
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['POST']);
    $controller = new LoginController(new AuthModel(db()));
    $controller->login(read_json_body());
}
