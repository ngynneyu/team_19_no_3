<?php
declare(strict_types=1);

class UserRegisterModel
{
    private PDO $db;

    public function __construct(PDO $db)
    {
        $this->db = $db;
    }

    public function beginTransaction(): void
    {
        $this->db->beginTransaction();
    }

    public function commit(): void
    {
        $this->db->commit();
    }

    public function rollBack(): void
    {
        if ($this->db->inTransaction()) {
            $this->db->rollBack();
        }
    }

    public function acquireEmailLock(string $email, int $timeoutSeconds = 5): bool
    {
        $lockName = 'crm_reg_' . sha1(strtolower(trim($email)));
        $stmt = $this->db->prepare('SELECT GET_LOCK(:name, :timeout) AS acquired');
        $stmt->bindValue(':name', $lockName, PDO::PARAM_STR);
        $stmt->bindValue(':timeout', $timeoutSeconds, PDO::PARAM_INT);
        $stmt->execute();
        $row = $stmt->fetch();
        return isset($row['acquired']) && (int) $row['acquired'] === 1;
    }

    public function releaseEmailLock(string $email): void
    {
        $lockName = 'crm_reg_' . sha1(strtolower(trim($email)));
        $stmt = $this->db->prepare('SELECT RELEASE_LOCK(:name)');
        $stmt->execute(['name' => $lockName]);
    }

    public function findByEmail(string $email): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, email, avatar, status, created FROM users WHERE email = :email LIMIT 1'
        );
        $stmt->execute(['email' => $email]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    public function findByEmailForUpdate(string $email): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, email, avatar, status, created FROM users WHERE email = :email LIMIT 1 FOR UPDATE'
        );
        $stmt->execute(['email' => $email]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    public function deleteExpiredPendingUser(int $id): int
    {
        $stmt = $this->db->prepare('DELETE FROM users WHERE id = :id AND status = 0');
        $stmt->execute(['id' => $id]);
        return $stmt->rowCount();
    }

    public function insertPendingUser(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO users (
                email, password, name, avatar, status,
                activation_token, token_expired, last_login,
                reset_requested, reset_requested_at, updated, created
            ) VALUES (
                :email, :password, :name, :avatar, 0,
                :activation_token, :token_expired, NULL,
                0, NULL, :updated, :created
            )'
        );
        $stmt->execute([
            'email' => $data['email'],
            'password' => $data['password'],
            'name' => $data['name'],
            'avatar' => $data['avatar'],
            'activation_token' => $data['activation_token'],
            'token_expired' => $data['token_expired'],
            'updated' => $data['created'],
            'created' => $data['created'],
        ]);
        return (int) $this->db->lastInsertId();
    }

    public function deletePendingUserByIdAndToken(int $id, string $token): int
    {
        $stmt = $this->db->prepare(
            'DELETE FROM users WHERE id = :id AND status = 0 AND activation_token = :token'
        );
        $stmt->execute(['id' => $id, 'token' => $token]);
        return $stmt->rowCount();
    }
}
