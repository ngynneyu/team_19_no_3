<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../model/user_activate.php';

class UserActivateController
{
    public const MSG_SUCCESS = 'Kích hoạt tài khoản thành công. Bạn có thể đăng nhập.';
    public const MSG_INVALID = 'Liên kết kích hoạt không hợp lệ hoặc đã được sử dụng.';
    public const MSG_EXPIRED = 'Liên kết kích hoạt đã hết hạn. Vui lòng đăng ký lại.';

    private UserActivateModel $model;
    /** @var callable():int */
    private $clock;
    private DateTimeZone $tz;

    public function __construct(UserActivateModel $model, ?callable $clock = null)
    {
        $this->model = $model;
        $this->clock = $clock ?? static fn(): int => time();
        $this->tz = new DateTimeZone('Asia/Ho_Chi_Minh');
    }

    public function handle(array $query): void
    {
        $hasToken = array_key_exists('token', $query);
        $result = $this->evaluate($hasToken, $query['token'] ?? null);
        json_response(
            $result['success'],
            $result['message'],
            $result['data'],
            $result['status'],
            $result['errors']
        );
    }

    /**
     * @return array{success:bool,status:int,message:string,data:mixed,errors:array<string,string>}
     */
    public function evaluate(bool $hasToken, mixed $rawToken): array
    {
        if (!$hasToken || !is_string($rawToken) || !$this->isTokenSyntaxValid($rawToken)) {
            return $this->invalidResult(422, ['token' => self::MSG_INVALID]);
        }

        if (!$this->model->beginTransaction()) {
            throw new RuntimeException('Failed to start activation transaction.');
        }

        try {
            $row = $this->model->findPendingByTokenForUpdate($rawToken);
            if ($row === null || !$this->matchesStoredToken($row, $rawToken)) {
                $this->model->rollBack();
                return $this->invalidResult(404);
            }

            $nowDt = (new DateTimeImmutable('@' . (int) ($this->clock)()))->setTimezone($this->tz);
            $nowStr = $nowDt->format('Y-m-d H:i:s');
            $expiredDt = $this->parseDateTime($row['token_expired'] ?? null);
            if ($expiredDt === null) {
                $this->model->rollBack();
                return $this->invalidResult(404);
            }
            if ($expiredDt < $nowDt) {
                $this->model->rollBack();
                return $this->expiredResult();
            }

            $affected = $this->model->activatePendingUser((int) $row['id'], $rawToken, $nowStr);
            if ($affected === 1) {
                if (!$this->model->commit()) {
                    throw new RuntimeException('Failed to commit activation transaction.');
                }
                return [
                    'success' => true,
                    'status' => 200,
                    'message' => self::MSG_SUCCESS,
                    'data' => ['status' => 'activated'],
                    'errors' => [],
                ];
            }

            // Re-check with fresh clock in case expiry crossed between check and conditional UPDATE.
            $recheck = $this->model->findPendingByTokenForUpdate($rawToken);
            $recheckNowDt = (new DateTimeImmutable('@' . (int) ($this->clock)()))->setTimezone($this->tz);
            $this->model->rollBack();
            if ($recheck !== null && $this->matchesStoredToken($recheck, $rawToken)) {
                $recheckExpired = $this->parseDateTime($recheck['token_expired'] ?? null);
                if ($recheckExpired !== null && $recheckExpired < $recheckNowDt) {
                    return $this->expiredResult();
                }
            }

            return $this->invalidResult(404);
        } catch (Throwable $e) {
            if ($this->model->inTransaction()) {
                try {
                    $this->model->rollBack();
                } catch (Throwable) {
                    // Preserve the original failure.
                }
            }
            throw $e;
        }
    }

    private function isTokenSyntaxValid(string $token): bool
    {
        if ($token === '' || strlen($token) > 64) {
            return false;
        }
        if (!mb_check_encoding($token, 'UTF-8')) {
            return false;
        }
        // Reject whitespace and control characters.
        return preg_match('/[\s\x00-\x1F\x7F]/u', $token) === 0;
    }

    private function matchesStoredToken(array $row, string $inputToken): bool
    {
        $stored = $row['activation_token'] ?? '';
        return is_string($stored) && $stored !== '' && hash_equals($stored, $inputToken);
    }

    private function parseDateTime(mixed $value): ?DateTimeImmutable
    {
        if (!is_string($value) || $value === '') {
            return null;
        }
        $dt = DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $value, $this->tz);
        if ($dt === false || $dt->format('Y-m-d H:i:s') !== $value) {
            return null;
        }
        return $dt;
    }

    /**
     * @param array<string,string> $errors
     * @return array{success:bool,status:int,message:string,data:null,errors:array<string,string>}
     */
    private function invalidResult(int $status, array $errors = []): array
    {
        return [
            'success' => false,
            'status' => $status,
            'message' => self::MSG_INVALID,
            'data' => null,
            'errors' => $errors,
        ];
    }

    /**
     * @return array{success:bool,status:int,message:string,data:null,errors:array<string,string>}
     */
    private function expiredResult(): array
    {
        return [
            'success' => false,
            'status' => 410,
            'message' => self::MSG_EXPIRED,
            'data' => null,
            'errors' => ['token' => self::MSG_EXPIRED],
        ];
    }
}

$scriptReal = realpath($_SERVER['SCRIPT_FILENAME'] ?? '');
$fileReal = realpath(__FILE__);
if ($scriptReal !== false && $fileReal !== false && $scriptReal === $fileReal) {
    api_init();
    require_method(['GET']);
    $controller = new UserActivateController(new UserActivateModel(db()));
    $controller->handle($_GET);
}
