<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../common/upload.php';
require_once __DIR__ . '/../common/mail.php';
require_once __DIR__ . '/../model/user_register.php';

function is_pending_registration_expired(string $created, int $nowTs): bool
{
    $clean = explode('.', trim($created))[0];
    $tz = new DateTimeZone('Asia/Ho_Chi_Minh');
    $createdAt = DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $clean, $tz);
    if ($createdAt === false) {
        return false;
    }
    return ($nowTs - $createdAt->getTimestamp()) > 86400;
}

function validate_register_text_fields(array $input): array
{
    $errors = [];

    $rawEmail = $input['email'] ?? null;
    $email = '';
    if (!is_string($rawEmail) || !mb_check_encoding($rawEmail, 'UTF-8')) {
        $errors['email'] = 'Hãy nhập email.';
    } else {
        $email = mb_strtolower(trim($rawEmail), 'UTF-8');
        if ($email === '') {
            $errors['email'] = 'Hãy nhập email.';
        } elseif (mb_strlen($email, 'UTF-8') > 100) {
            $errors['email'] = 'Không nhập quá 100 ký tự.';
        } elseif (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            $errors['email'] = 'Email không đúng định dạng.';
        }
    }

    $rawPassword = $input['password'] ?? null;
    $password = '';
    if (!is_string($rawPassword) || !mb_check_encoding($rawPassword, 'UTF-8') || str_contains($rawPassword, "\0")) {
        $errors['password'] = 'Hãy nhập mật khẩu.';
    } else {
        $password = $rawPassword;
        $passLen = mb_strlen($password, 'UTF-8');
        if ($passLen === 0) {
            $errors['password'] = 'Hãy nhập mật khẩu.';
        } elseif ($passLen < 8 || $passLen > 32) {
            $errors['password'] = 'Mật khẩu từ 8 đến 32 ký tự.';
        } elseif (preg_match('/[A-Za-z]/', $password) !== 1 || preg_match('/[0-9]/', $password) !== 1) {
            $errors['password'] = 'Mật khẩu phải có cả chữ và số.';
        }
    }

    $rawConfirm = $input['password_confirm'] ?? null;
    if (!is_string($rawConfirm) || $rawConfirm === '') {
        $errors['password_confirm'] = 'Hãy nhập lại mật khẩu.';
    } elseif ($rawConfirm !== $password) {
        $errors['password_confirm'] = 'Mật khẩu nhập lại không khớp.';
    }

    $rawName = $input['name'] ?? null;
    $name = '';
    if (!is_string($rawName) || !mb_check_encoding($rawName, 'UTF-8')) {
        $errors['name'] = 'Hãy nhập tên hiển thị.';
    } else {
        $name = trim($rawName);
        if ($name === '') {
            $errors['name'] = 'Hãy nhập tên hiển thị.';
        } elseif (mb_strlen($name, 'UTF-8') > 50) {
            $errors['name'] = 'Không nhập quá 50 ký tự.';
        }
    }

    return [
        'values' => ['email' => $email, 'password' => $password, 'name' => $name],
        'errors' => $errors,
    ];
}

class RegisterController
{
    private UserRegisterModel $model;
    /** @var callable */
    private $mailer;
    /** @var callable */
    private $clock;

    public function __construct(
        UserRegisterModel $model,
        ?callable $mailer = null,
        ?callable $clock = null
    ) {
        $this->model = $model;
        $this->mailer = $mailer ?? static fn(string $to, string $name, string $token): bool => send_activation_email($to, $name, $token);
        $this->clock = $clock ?? static fn(): int => time();
    }

    public function handle(): void
    {
        require_csrf_token();

        $auth = current_auth(db());
        if ($auth !== null) {
            if (($auth['role'] ?? '') === 'user') {
                throw new ApiException(403, 'Bạn đã đăng nhập.', ['reason' => 'already_logged_in', 'redirect' => 'profile']);
            }
            throw new ApiException(403, 'Không thể đăng ký khi đang đăng nhập Admin.', ['reason' => 'wrong_role']);
        }

        [$input, $avatarFile] = $this->readRequestData();
        $action = is_string($input['action'] ?? null) ? strtolower(trim($input['action'])) : 'register';

        if ($action === 'cancel') {
            $this->cancelStep($input);
        }
        if ($action === 'validate') {
            $this->validateStep($input, $avatarFile);
        }
        if ($action === 'register') {
            $this->registerStep($input, $avatarFile);
        }
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['action' => 'Thao tác không hợp lệ.']);
    }

    public function cancelStep(array $input): void
    {
        $draftTokenInput = is_string($input['draft_avatar_token'] ?? null) ? trim($input['draft_avatar_token']) : '';
        if ($draftTokenInput === '') {
            json_response(true, 'Không có tệp tạm cần hủy.', ['cancelled' => false], 200);
        }
        $cancelled = $this->clearSessionDraftIfMatches($draftTokenInput);
        $message = $cancelled ? 'Đã hủy tệp tạm.' : 'Bỏ qua hủy tệp tạm cũ.';
        json_response(true, $message, ['cancelled' => $cancelled], 200);
    }

    public function validateStep(array $input, ?array $avatarFile, bool $checkUploadedFile = true): void
    {
        $checked = validate_register_text_fields($input);
        $errors = $checked['errors'];
        $values = $checked['values'];
        $nowTs = ($this->clock)();

        if (!isset($errors['email'])) {
            $existing = $this->model->findByEmail($values['email']);
            if ($existing !== null && !$this->canReplaceExisting($existing, $nowTs)) {
                $errors['email'] = 'Email đã được đăng ký.';
            }
        }

        $removeAvatar = in_array($input['remove_avatar'] ?? null, [true, 1, '1', 'true'], true);
        $draftTokenInput = is_string($input['draft_avatar_token'] ?? null) ? trim($input['draft_avatar_token']) : '';
        $hasNewFile = $avatarFile !== null && (int) ($avatarFile['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE;

        $validatedAvatar = null;
        $draftInfo = null;
        if ($hasNewFile) {
            try {
                $validatedAvatar = validate_avatar_upload($avatarFile, $checkUploadedFile);
            } catch (ApiException $e) {
                $errors = array_merge($errors, $e->errors);
            }
        } elseif (!$removeAvatar && $draftTokenInput !== '') {
            $draftInfo = $this->getMatchingSessionDraft($draftTokenInput);
            if ($draftInfo === null) {
                $errors['avatar'] = 'Ảnh tạm đã hết hạn, vui lòng chọn lại ảnh.';
            }
        }

        if ($errors !== []) {
            throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', $errors);
        }

        if ($validatedAvatar !== null) {
            $this->clearSessionDraft();
            $tempName = stage_temp_avatar($validatedAvatar);
            $draftInfo = [
                'token' => bin2hex(random_bytes(16)),
                'tmp_name' => $tempName,
                'ext' => $validatedAvatar['ext'],
                'original_name' => $validatedAvatar['original_name'],
                'size' => $validatedAvatar['size'],
                'created_at' => $nowTs,
            ];
            $_SESSION['register_draft'] = $draftInfo;
        } elseif ($removeAvatar) {
            $this->clearSessionDraft();
        }

        json_response(true, 'OK', [
            'email' => $values['email'],
            'name' => $values['name'],
            'avatar_name' => $draftInfo['original_name'] ?? '',
            'avatar_size' => $draftInfo['size'] ?? 0,
            'avatar_draft_token' => $draftInfo['token'] ?? '',
        ], 200);
    }

    public function registerStep(array $input, ?array $avatarFile, bool $checkUploadedFile = true): void
    {
        $checked = validate_register_text_fields($input);
        $errors = $checked['errors'];
        $values = $checked['values'];
        $nowTs = ($this->clock)();

        $draftTokenInput = is_string($input['draft_avatar_token'] ?? null) ? trim($input['draft_avatar_token']) : '';
        $hasNewFile = $avatarFile !== null && (int) ($avatarFile['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE;
        $validatedAvatar = null;
        $usingDraft = false;

        if ($hasNewFile) {
            try {
                $validatedAvatar = validate_avatar_upload($avatarFile, $checkUploadedFile);
            } catch (ApiException $e) {
                $errors = array_merge($errors, $e->errors);
            }
        } elseif ($draftTokenInput !== '') {
            $draft = $this->getMatchingSessionDraft($draftTokenInput);
            $draftPath = $draft !== null ? temp_avatar_path((string) $draft['tmp_name']) : null;
            if ($draft === null || $draftPath === null) {
                $errors['avatar'] = 'Ảnh tạm đã hết hạn, vui lòng chọn lại ảnh.';
            } else {
                try {
                    $validatedAvatar = validate_avatar_upload([
                        'error' => UPLOAD_ERR_OK,
                        'tmp_name' => $draftPath,
                        'name' => (string) $draft['original_name'],
                    ], false);
                    $usingDraft = true;
                } catch (ApiException $e) {
                    $this->clearSessionDraft();
                    $errors = array_merge($errors, $e->errors);
                }
            }
        }

        if ($errors !== []) {
            throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', $errors);
        }

        if (!$this->model->acquireEmailLock($values['email'], 5)) {
            throw new ApiException(503, 'Yêu cầu đăng ký cho email này đang được xử lý, vui lòng thử lại sau ít phút.');
        }

        $lockReleased = false;
        $newAvatarFilename = '';
        $oldAvatarToDelete = '';
        $newUserId = 0;
        $activationToken = bin2hex(random_bytes(32));
        $createdStr = date('Y-m-d H:i:s', $nowTs);
        $expiredStr = date('Y-m-d H:i:s', $nowTs + 86400);

        try {
            try {
                $this->model->beginTransaction();

                $existing = $this->model->findByEmailForUpdate($values['email']);
                if ($existing !== null) {
                    if (!$this->canReplaceExisting($existing, $nowTs)) {
                        $this->model->rollBack();
                        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['email' => 'Email đã được đăng ký.']);
                    }
                    $oldAvatarToDelete = (string) ($existing['avatar'] ?? '');
                    try {
                        $deleted = $this->model->deleteExpiredPendingUser((int) $existing['id']);
                    } catch (PDOException $fkError) {
                        $this->model->rollBack();
                        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['email' => 'Email đã được đăng ký.']);
                    }
                    if ($deleted !== 1) {
                        $this->model->rollBack();
                        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['email' => 'Email đã được đăng ký.']);
                    }
                }

                if ($validatedAvatar !== null) {
                    $newAvatarFilename = commit_avatar_from_validated($validatedAvatar, $usingDraft);
                }

                $newUserId = $this->model->insertPendingUser([
                    'email' => $values['email'],
                    'password' => password_hash($values['password'], PASSWORD_DEFAULT),
                    'name' => $values['name'],
                    'avatar' => $newAvatarFilename,
                    'activation_token' => $activationToken,
                    'token_expired' => $expiredStr,
                    'created' => $createdStr,
                ]);

                $this->model->commit();
            } catch (PDOException $pdoError) {
                $this->model->rollBack();
                if ($newAvatarFilename !== '') {
                    delete_avatar_file($newAvatarFilename);
                }
                if ((int) ($pdoError->errorInfo[1] ?? 0) === 1062) {
                    throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['email' => 'Email đã được đăng ký.']);
                }
                throw $pdoError;
            } catch (Throwable $error) {
                $this->model->rollBack();
                if ($newAvatarFilename !== '') {
                    delete_avatar_file($newAvatarFilename);
                }
                throw $error;
            }

            if ($oldAvatarToDelete !== '' && $oldAvatarToDelete !== $newAvatarFilename) {
                delete_avatar_file($oldAvatarToDelete);
            }
            $this->clearSessionDraft();

            $mailSent = false;
            try {
                $mailSent = (bool) ($this->mailer)($values['email'], $values['name'], $activationToken);
            } catch (Throwable $mailError) {
                error_log('[register] activation mailer threw exception');
                $mailSent = false;
            }

            if (!$mailSent) {
                try {
                    $this->model->deletePendingUserByIdAndToken($newUserId, $activationToken);
                } finally {
                    if ($newAvatarFilename !== '') {
                        delete_avatar_file($newAvatarFilename);
                    }
                }
                throw new ApiException(502, 'Không gửi được email kích hoạt, vui lòng thử lại sau.');
            }
        } finally {
            $this->model->releaseEmailLock($values['email']);
            $lockReleased = true;
        }

        if (!$lockReleased) {
            $this->model->releaseEmailLock($values['email']);
        }

        $message = sprintf(
            'Đăng ký thành công. Email kích hoạt đã được gửi tới %s. Vui lòng bấm vào liên kết trong email trong vòng 24 giờ.',
            $values['email']
        );
        json_response(true, $message, [
            'email' => $values['email'],
            'token_expired' => $expiredStr,
        ], 201);
    }

    private function canReplaceExisting(array $existing, int $nowTs): bool
    {
        return (int) ($existing['status'] ?? -1) === 0
            && is_pending_registration_expired((string) ($existing['created'] ?? ''), $nowTs);
    }

    private function getMatchingSessionDraft(string $token): ?array
    {
        start_app_session();
        $draft = $_SESSION['register_draft'] ?? null;
        if (!is_array($draft) || !isset($draft['token'], $draft['tmp_name'])) {
            return null;
        }
        if (!hash_equals((string) $draft['token'], $token)) {
            return null;
        }
        return temp_avatar_path((string) $draft['tmp_name']) !== null ? $draft : null;
    }

    private function clearSessionDraft(): void
    {
        start_app_session();
        if (isset($_SESSION['register_draft']) && is_array($_SESSION['register_draft'])) {
            delete_temp_avatar((string) ($_SESSION['register_draft']['tmp_name'] ?? ''));
        }
        unset($_SESSION['register_draft']);
    }

    private function clearSessionDraftIfMatches(string $token): bool
    {
        start_app_session();
        $draft = $_SESSION['register_draft'] ?? null;
        if (!is_array($draft) || !isset($draft['token'])) {
            return false;
        }
        $currentToken = (string) $draft['token'];
        if ($currentToken === '' || !hash_equals($currentToken, $token)) {
            return false;
        }
        delete_temp_avatar((string) ($draft['tmp_name'] ?? ''));
        unset($_SESSION['register_draft']);
        return true;
    }

    private function readRequestData(): array
    {
        $contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
        if ($contentType === 'application/json') {
            return [read_json_body(), null];
        }

        $contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
        if ($contentType === 'multipart/form-data' && $contentLength > 0 && $_POST === [] && $_FILES === []) {
            throw avatar_too_large_error();
        }

        $avatarFile = isset($_FILES['avatar']) && is_array($_FILES['avatar']) ? $_FILES['avatar'] : null;
        return [$_POST, $avatarFile];
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['POST']);
    $controller = new RegisterController(new UserRegisterModel(db()));
    $controller->handle();
}
