<?php
declare(strict_types=1);

class ProfileModel
{
    public function __construct(private PDO $db)
    {
    }

    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare('SELECT id, email, password, name, avatar, status, session_version FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    public function findByIdForUpdate(int $id): ?array
    {
        $stmt = $this->db->prepare('SELECT id, email, password, name, avatar, status, session_version FROM users WHERE id = :id LIMIT 1 FOR UPDATE');
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    public function updateProfile(int $id, string $name, string $avatar): void
    {
        $stmt = $this->db->prepare('UPDATE users SET name = :name, avatar = :avatar WHERE id = :id AND status = 1');
        $stmt->execute(['name' => $name, 'avatar' => $avatar, 'id' => $id]);
        if ($stmt->rowCount() === 0) {
            $current = $this->findById($id);
            if ($current === null || (int) $current['status'] !== 1) {
                throw new ApiException(401, 'Vui lòng đăng nhập lại.');
            }
        }
    }

    public function updatePassword(int $id, string $passwordHash): int
    {
        $stmt = $this->db->prepare('UPDATE users SET password = :password, session_version = session_version + 1 WHERE id = :id AND status = 1');
        $stmt->execute(['password' => $passwordHash, 'id' => $id]);
        if ($stmt->rowCount() !== 1) {
            throw new ApiException(401, 'Vui lòng đăng nhập lại.');
        }
        $stmt = $this->db->prepare('SELECT session_version FROM users WHERE id = :id');
        $stmt->execute(['id' => $id]);
        return (int) $stmt->fetchColumn();
    }

    public function isAvatarReferencedByAnotherUser(string $avatar, int $userId): bool
    {
        if ($avatar === '') {
            return false;
        }
        $stmt = $this->db->prepare('SELECT 1 FROM users WHERE avatar = :avatar AND id <> :id LIMIT 1');
        $stmt->execute(['avatar' => $avatar, 'id' => $userId]);
        return $stmt->fetchColumn() !== false;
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
}
