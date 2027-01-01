<?php
declare(strict_types=1);

class ProfileModel
{
    public function __construct(private PDO $db)
    {
    }

    public function lockActiveUser(int $id, int $sessionVersion): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT name, avatar, password FROM users
             WHERE id = :id AND status = 1 AND session_version = :version FOR UPDATE'
        );
        $stmt->execute(['id' => $id, 'version' => $sessionVersion]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    public function updateProfile(int $id, string $name, string $avatar): void
    {
        $stmt = $this->db->prepare('UPDATE users SET name = :name, avatar = :avatar WHERE id = :id AND status = 1');
        $stmt->execute(['name' => $name, 'avatar' => $avatar, 'id' => $id]);
        // The active row is already locked. An unchanged name and avatar affect zero rows.
    }

    public function updatePassword(int $id, string $passwordHash): int
    {
        $stmt = $this->db->prepare('UPDATE users SET password = :password, session_version = session_version + 1 WHERE id = :id AND status = 1');
        $stmt->execute(['password' => $passwordHash, 'id' => $id]);
        if ($stmt->rowCount() !== 1) {
            throw new ApiException(403, 'Vui lòng đăng nhập lại.', ['reason' => 'session_required']);
        }
        $stmt = $this->db->prepare('SELECT session_version FROM users WHERE id = :id');
        $stmt->execute(['id' => $id]);
        return (int) $stmt->fetchColumn();
    }

    public function isAvatarReferenced(string $avatar): bool
    {
        if ($avatar === '') {
            return false;
        }
        $stmt = $this->db->prepare('SELECT 1 FROM users WHERE avatar = :avatar LIMIT 1');
        $stmt->execute(['avatar' => $avatar]);
        return $stmt->fetchColumn() !== false;
    }

    public function beginTransaction(): void
    {
        $this->db->beginTransaction();
    }

    public function commit(): void
    {
        if (!$this->db->commit()) {
            throw new PDOException('Profile transaction commit failed.');
        }
    }

    public function rollBack(): void
    {
        if ($this->db->inTransaction()) {
            $this->db->rollBack();
        }
    }
}
