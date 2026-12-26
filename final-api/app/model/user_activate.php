<?php
declare(strict_types=1);

class UserActivateModel
{
    private PDO $db;

    public function __construct(PDO $db)
    {
        $this->db = $db;
    }

    public function beginTransaction(): bool
    {
        return $this->db->beginTransaction();
    }

    public function commit(): bool
    {
        return $this->db->commit();
    }

    public function rollBack(): bool
    {
        return $this->db->rollBack();
    }

    public function inTransaction(): bool
    {
        return $this->db->inTransaction();
    }

    /**
     * Find a pending user row (status = 0) by activation token.
     * Selects only non-sensitive fields needed to verify expiry and update atomically.
     */
    public function findPendingByToken(string $token): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, activation_token, token_expired
             FROM users
             WHERE activation_token = :token AND status = 0
             LIMIT 1'
        );
        $stmt->execute(['token' => $token]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    /**
     * Lock and find a pending user row (status = 0) by activation token inside a transaction.
     */
    public function findPendingByTokenForUpdate(string $token): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, activation_token, token_expired
             FROM users
             WHERE activation_token = :token AND status = 0
             LIMIT 1
             FOR UPDATE'
        );
        $stmt->execute(['token' => $token]);
        $row = $stmt->fetch();
        return is_array($row) ? $row : null;
    }

    /**
     * Atomically activate a pending user exactly once if token matches and is not expired.
     * Returns affected row count (1 on success, 0 if already used, locked, deleted, or expired).
     */
    public function activatePendingUser(int $id, string $token, string $nowStr): int
    {
        $stmt = $this->db->prepare(
            "UPDATE users
             SET status = 1,
                 activation_token = '',
                 token_expired = NULL
             WHERE id = :id
               AND status = 0
               AND activation_token = :token
               AND token_expired IS NOT NULL
               AND token_expired >= :now"
        );
        $stmt->execute([
            'id' => $id,
            'token' => $token,
            'now' => $nowStr,
        ]);
        return $stmt->rowCount();
    }
}
