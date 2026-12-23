<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/../../final-api/app/model/customer_activity.php';

final class ActivityRollbackTestPdo extends PDO
{
    public int $rollbacks = 0;

    public function __construct(
        public Throwable $original,
        private bool $active,
        private bool $rollbackFails,
    ) {
    }

    public function beginTransaction(): bool
    {
        return true;
    }

    public function prepare(string $query, array $options = []): PDOStatement|false
    {
        throw $this->original;
    }

    public function inTransaction(): bool
    {
        return $this->active;
    }

    public function rollBack(): bool
    {
        $this->rollbacks++;
        if (!$this->active || $this->rollbackFails) {
            throw new PDOException('Rollback unavailable');
        }
        return true;
    }
}

foreach ([[true, false], [false, false], [true, true]] as [$active, $rollbackFails]) {
    $original = new PDOException('Original database failure');
    $pdo = new ActivityRollbackTestPdo($original, $active, $rollbackFails);
    $caught = null;
    try {
        (new CustomerActivityModel($pdo))->add(1, 1, []);
    } catch (Throwable $error) {
        $caught = $error;
    }
    if ($caught !== $original || $pdo->rollbacks !== (int) $active) {
        throw new RuntimeException('Rollback masked the original error or ran without a transaction');
    }
}
echo "OK 3 rollback cases\n";
