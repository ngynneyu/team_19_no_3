<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../common/upload.php';
require_once __DIR__ . '/../common/mail.php';
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/../model/admin_user.php';

const ADMIN_USER_HAS_CUSTOMERS_MESSAGE = 'User đã có dữ liệu khách hàng, không thể xóa. Hãy khóa tài khoản.';
const ADMIN_USER_RESET_MAIL_FAILED_MESSAGE = 'Không gửi được email, vui lòng thử lại.';
const ADMIN_USER_RESET_ALREADY_HANDLED_MESSAGE = 'Yêu cầu cấp lại mật khẩu đã được xử lý hoặc không còn hiệu lực.';

function generate_temporary_password(int $length = 10): string
{
    if ($length < 3) {
        throw new InvalidArgumentException('Temporary password length must be at least 3.');
    }
    $upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    $lower = 'abcdefghijklmnopqrstuvwxyz';
    $digits = '0123456789';
    $all = $upper . $lower . $digits;

    $chars = [
        $upper[random_int(0, strlen($upper) - 1)],
        $lower[random_int(0, strlen($lower) - 1)],
        $digits[random_int(0, strlen($digits) - 1)],
    ];
    $allMax = strlen($all) - 1;
    for ($i = count($chars); $i < $length; $i++) {
        $chars[] = $all[random_int(0, $allMax)];
    }
    for ($i = count($chars) - 1; $i > 0; $i--) {
        $j = random_int(0, $i);
        [$chars[$i], $chars[$j]] = [$chars[$j], $chars[$i]];
    }
    return implode('', $chars);
}

function admin_user_list_filters(array $query): array
{
    $errors = [];
    $keyword = '';
    if (isset($query['q'])) {
        try {
            $keyword = preg_replace('/^[\s\p{Z}]+|[\s\p{Z}]+$/u', '', search_keyword($query)) ?? '';
        } catch (ApiException) {
            $errors['q'] = 'Từ khóa không hợp lệ. Vui lòng nhập tối đa 100 ký tự.';
        }
    }

    $rawStatus = $query['status'] ?? '';
    $status = null;
    if (!in_array($rawStatus, ['', '0', '1', '2'], true)) {
        $errors['status'] = 'Trạng thái lọc không hợp lệ.';
    } elseif ($rawStatus !== '') {
        $status = (int) $rawStatus;
    }

    $rawReset = $query['reset_requested'] ?? '';
    if (!in_array($rawReset, ['', '0', '1'], true)) {
        $errors['reset_requested'] = 'Bộ lọc yêu cầu reset không hợp lệ.';
    }

    $rawPage = $query['page'] ?? '1';
    $page = is_array($rawPage)
        ? false
        : filter_var($rawPage, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 1000001]]);
    if ($page === false) {
        $errors['page'] = 'Trang không hợp lệ.';
    }

    $perPage = $query['per_page'] ?? '10';
    if (!in_array($perPage, ['10', '20'], true)) {
        $errors['per_page'] = 'Chỉ chọn 10 hoặc 20 dòng mỗi trang.';
    }

    if ($errors !== []) {
        throw new ApiException(422, 'Vui lòng kiểm tra bộ lọc.', $errors);
    }

    return [
        'keyword' => $keyword,
        'status' => $status,
        'reset_requested' => $rawReset === '1',
        'page' => $page,
        'per_page' => (int) $perPage,
    ];
}

function admin_user_validate_mutation(array $input): array
{
    $errors = [];
    $allowedActions = ['lock', 'unlock', 'delete', 'reset_password'];
    $action = $input['action'] ?? '';
    if (!is_string($action) || !in_array($action, $allowedActions, true)) {
        $errors['action'] = 'Thao tác không hợp lệ.';
    }

    $id = $input['id'] ?? null;
    if ((!is_int($id) && !is_string($id))
        || !preg_match('/\A[1-9][0-9]{0,9}\z/', (string) $id)
        || (int) $id > 2147483647) {
        $errors['id'] = 'ID tài khoản không hợp lệ.';
    }

    if ($errors !== []) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', $errors);
    }

    return ['action' => $action, 'id' => (int) $id];
}

class AdminUsersController
{
    /** @var callable(string, string, string): bool */
    private $mailer;

    /** @var callable(string): bool */
    private $avatarDeleter;

    public function __construct(
        private AdminUserModel $model,
        ?callable $mailer = null,
        ?callable $avatarDeleter = null
    ) {
        $this->mailer = $mailer ?? static fn(string $to, string $name, string $password): bool
            => send_password_reset_email($to, $name, $password);
        $this->avatarDeleter = $avatarDeleter ?? 'delete_avatar_file';
    }

    public function listUsers(array $query): array
    {
        return $this->model->searchUsers(admin_user_list_filters($query));
    }

    public function lockUser(int $id): array
    {
        $this->model->beginTransaction();
        try {
            $user = $this->model->findByIdForUpdate($id);
            if ($user === null) {
                $this->model->rollBack();
                throw new ApiException(404, 'Không tìm thấy tài khoản user.');
            }
            $currentStatus = (int) $user['status'];
            if ($currentStatus === 0) {
                $this->model->rollBack();
                throw new ApiException(409, 'Tài khoản chưa kích hoạt, không thể khóa hoặc mở khóa.');
            }
            if ($currentStatus === 2) {
                $this->model->rollBack();
                throw new ApiException(409, 'Tài khoản đã bị khóa trước đó.');
            }
            if ($this->model->updateStatusConditionally($id, 1, 2) !== 1) {
                $this->model->rollBack();
                throw new ApiException(409, 'Trạng thái tài khoản đã thay đổi. Vui lòng tải lại danh sách.');
            }
            $this->model->commit();
            return ['id' => $id, 'status' => 2];
        } catch (Throwable $error) {
            $this->model->rollBack();
            throw $error;
        }
    }

    public function unlockUser(int $id): array
    {
        $this->model->beginTransaction();
        try {
            $user = $this->model->findByIdForUpdate($id);
            if ($user === null) {
                $this->model->rollBack();
                throw new ApiException(404, 'Không tìm thấy tài khoản user.');
            }
            $currentStatus = (int) $user['status'];
            if ($currentStatus === 0) {
                $this->model->rollBack();
                throw new ApiException(409, 'Tài khoản chưa kích hoạt, không thể khóa hoặc mở khóa.');
            }
            if ($currentStatus === 1) {
                $this->model->rollBack();
                throw new ApiException(409, 'Tài khoản đang hoạt động, không cần mở khóa.');
            }
            if ($this->model->updateStatusConditionally($id, 2, 1) !== 1) {
                $this->model->rollBack();
                throw new ApiException(409, 'Trạng thái tài khoản đã thay đổi. Vui lòng tải lại danh sách.');
            }
            $this->model->commit();
            return ['id' => $id, 'status' => 1];
        } catch (Throwable $error) {
            $this->model->rollBack();
            throw $error;
        }
    }

    public function deleteUser(int $id): array
    {
        $avatarToDelete = '';
        $this->model->beginTransaction();
        try {
            $user = $this->model->findByIdForUpdate($id);
            if ($user === null) {
                $this->model->rollBack();
                throw new ApiException(404, 'Không tìm thấy tài khoản user.');
            }
            if ($this->model->hasCustomersForUpdate($id)) {
                $this->model->rollBack();
                throw new ApiException(409, ADMIN_USER_HAS_CUSTOMERS_MESSAGE);
            }
            $avatarToDelete = trim((string) ($user['avatar'] ?? ''));
            if ($this->model->deleteUserRow($id) !== 1) {
                $this->model->rollBack();
                throw new ApiException(404, 'Không tìm thấy tài khoản user.');
            }
            $this->model->commit();
        } catch (PDOException $error) {
            $this->model->rollBack();
            $mysqlCode = (int) ($error->errorInfo[1] ?? 0);
            if ($error->getCode() === '23000' && $mysqlCode === 1451) {
                throw new ApiException(409, ADMIN_USER_HAS_CUSTOMERS_MESSAGE);
            }
            throw $error;
        } catch (Throwable $error) {
            $this->model->rollBack();
            throw $error;
        }

        $result = ['id' => $id];
        if ($avatarToDelete === '') {
            return $result;
        }
        try {
            if (!$this->model->isAvatarReferenced($avatarToDelete)
                && ($this->avatarDeleter)($avatarToDelete) === false) {
                $result['avatar_cleanup_pending'] = true;
            }
        } catch (Throwable) {
            // Deletion already committed. Keep the file if ownership cannot be verified.
            error_log('Avatar cleanup pending, ref=' . hash('sha256', $avatarToDelete));
            $result['avatar_cleanup_pending'] = true;
        }
        return $result;
    }

    public function resetPassword(int $id): array
    {
        $tempPassword = generate_temporary_password(10);
        $passwordHash = password_hash($tempPassword, PASSWORD_DEFAULT);
        if (!is_string($passwordHash) || $passwordHash === '') {
            $tempPassword = '';
            unset($tempPassword);
            throw new RuntimeException('Failed to hash temporary password.');
        }

        $this->model->beginTransaction();
        try {
            $user = $this->model->findByIdForUpdate($id);
            if ($user === null) {
                $this->model->rollBack();
                throw new ApiException(404, 'Không tìm thấy tài khoản user.');
            }
            if ((int) $user['reset_requested'] !== 1) {
                $this->model->rollBack();
                throw new ApiException(409, ADMIN_USER_RESET_ALREADY_HANDLED_MESSAGE);
            }
            if ($this->model->applyPasswordReset($id, $passwordHash) !== 1) {
                $this->model->rollBack();
                throw new ApiException(409, ADMIN_USER_RESET_ALREADY_HANDLED_MESSAGE);
            }

            $email = (string) $user['email'];
            $name = (string) $user['name'];
            $mailSent = false;
            try {
                $mailSent = (bool) ($this->mailer)($email, $name, $tempPassword);
            } catch (Throwable) {
                log_mail_failure($email, 'reset password mailer exception');
                $mailSent = false;
            } finally {
                $tempPassword = '';
                unset($tempPassword);
            }

            if (!$mailSent) {
                $this->model->rollBack();
                throw new ApiException(502, ADMIN_USER_RESET_MAIL_FAILED_MESSAGE);
            }

            $this->model->commit();
            return ['id' => $id, 'reset_requested' => 0, 'email' => $email];
        } catch (Throwable $error) {
            $tempPassword = '';
            unset($tempPassword);
            $this->model->rollBack();
            throw $error;
        }
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    $method = require_method(['GET', 'POST']);
    $pdo = db();
    require_admin_auth($pdo);

    $controller = new AdminUsersController(new AdminUserModel($pdo));
    if ($method === 'GET') {
        json_response(true, 'Đã tải danh sách tài khoản user.', $controller->listUsers($_GET));
    }

    require_csrf_token();
    $payload = admin_user_validate_mutation(read_json_body());
    $action = $payload['action'];
    $id = $payload['id'];

    if ($action === 'lock') {
        json_response(true, 'Đã khóa tài khoản.', $controller->lockUser($id));
    }
    if ($action === 'unlock') {
        json_response(true, 'Đã mở khóa tài khoản.', $controller->unlockUser($id));
    }
    if ($action === 'delete') {
        $result = $controller->deleteUser($id);
        $message = !empty($result['avatar_cleanup_pending'])
            ? 'Đã xóa tài khoản user. Ảnh đại diện cần được dọn lại.'
            : 'Đã xóa tài khoản user.';
        json_response(true, $message, $result);
    }
    $result = $controller->resetPassword($id);
    json_response(true, "Đã gửi mật khẩu mới tới {$result['email']}.", $result);
}
