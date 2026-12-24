<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../model/forgot_password.php';

const FORGOT_PASSWORD_RATE_LIMIT = 5;
const FORGOT_PASSWORD_WINDOW_SECONDS = 600;
const FORGOT_PASSWORD_SESSION_KEY = 'forgot_password_attempts';
const FORGOT_PASSWORD_SUCCESS_MESSAGE = 'Đã ghi nhận yêu cầu. Nếu email đã đăng ký, mật khẩu mới sẽ được gửi tới email sau khi quản trị viên xác nhận.';
const FORGOT_PASSWORD_RATE_LIMIT_MESSAGE = 'Vui lòng thử lại sau.';
const FORGOT_PASSWORD_MAX_EMAIL_LENGTH = 100;

/**
 * Validate and normalize the email field for a forgot-password request.
 */
function validate_forgot_password_email(array $input): string
{
    $rawEmail = $input['email'] ?? null;
    if (!is_string($rawEmail) || !mb_check_encoding($rawEmail, 'UTF-8')) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['email' => 'Hãy nhập email.']);
    }

    $email = trim($rawEmail);
    if ($email === '') {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['email' => 'Hãy nhập email.']);
    }

    if (
        preg_match('/[\x00-\x1F\x7F]/', $rawEmail) === 1
        || filter_var($email, FILTER_VALIDATE_EMAIL) === false
    ) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['email' => 'Email không đúng định dạng.']);
    }

    return strtolower($email);
}

class ForgotPasswordController
{
    private ForgotPasswordModel $model;
    /** @var callable(): int */
    private $clock;

    public function __construct(ForgotPasswordModel $model, ?callable $clock = null)
    {
        $this->model = $model;
        $this->clock = $clock ?? static fn(): int => time();
    }

    public function handle(): void
    {
        require_csrf_token();
        $this->submit(read_json_body());
    }

    public function submit(array $input): void
    {
        $email = validate_forgot_password_email($input);

        start_app_session();
        $nowTs = ($this->clock)();
        $recentAttempts = $this->pruneAttempts($nowTs);

        if (count($recentAttempts) >= FORGOT_PASSWORD_RATE_LIMIT) {
            $_SESSION[FORGOT_PASSWORD_SESSION_KEY] = $recentAttempts;
            throw new ApiException(429, FORGOT_PASSWORD_RATE_LIMIT_MESSAGE);
        }

        if (mb_strlen($email, 'UTF-8') <= FORGOT_PASSWORD_MAX_EMAIL_LENGTH) {
            $this->model->markResetRequestedIfActive($email);
        }

        $recentAttempts[] = $nowTs;
        $_SESSION[FORGOT_PASSWORD_SESSION_KEY] = $recentAttempts;

        json_response(true, FORGOT_PASSWORD_SUCCESS_MESSAGE, null, 200);
    }

    /**
     * Keep only valid timestamps strictly inside the trailing 10-minute window.
     *
     * @return list<int>
     */
    private function pruneAttempts(int $nowTs): array
    {
        $raw = $_SESSION[FORGOT_PASSWORD_SESSION_KEY] ?? [];
        if (!is_array($raw)) {
            return [];
        }

        $cutoff = $nowTs - FORGOT_PASSWORD_WINDOW_SECONDS;
        $kept = [];
        foreach ($raw as $ts) {
            if (is_int($ts) && $ts > $cutoff && $ts <= $nowTs) {
                $kept[] = $ts;
            }
        }
        sort($kept);
        return $kept;
    }
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['POST']);
    $controller = new ForgotPasswordController(new ForgotPasswordModel(db()));
    $controller->handle();
}
