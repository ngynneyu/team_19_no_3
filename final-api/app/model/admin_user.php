<?php
declare(strict_types=1);

class AdminUserModel
{
    public function __construct(private PDO $db)
    {
    }

    public function beginTransaction(): void
    {
        if (!$this->db->inTransaction()) {
            $this->db->beginTransaction();
        }
    }

    public function commit(): void
    {
        if ($this->db->inTransaction()) {
            $this->db->commit();
        }
    }

    public function rollBack(): void
    {
        if ($this->db->inTransaction()) {
            $this->db->rollBack();
        }
    }

    public function searchUsers(array $filters): array
    {
        $conditions = [];
        $parameters = [];

        $keyword = (string) ($filters['keyword'] ?? '');
        if ($keyword !== '') {
            $pattern = '%' . strtr($keyword, ['!' => '!!', '%' => '!%', '_' => '!_']) . '%';
            $conditions[] = "(u.email LIKE :email ESCAPE '!' OR u.name LIKE :name ESCAPE '!')";
            $parameters['email'] = $pattern;
            $parameters['name'] = $pattern;
        }

        if ($filters['status'] !== null) {
            $conditions[] = 'u.status = :status';
            $parameters['status'] = (int) $filters['status'];
        }

        if (!empty($filters['reset_requested'])) {
            $conditions[] = 'u.reset_requested = 1';
        }

        $where = $conditions === [] ? '' : 'WHERE ' . implode(' AND ', $conditions);
        $perPage = (int) $filters['per_page'];

        $this->beginTransaction();
        try {
            $countStmt = $this->db->prepare("SELECT COUNT(*) FROM users u {$where}");
            foreach ($parameters as $key => $value) {
                $countStmt->bindValue($key, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
            }
            $countStmt->execute();
            $total = (int) $countStmt->fetchColumn();

            $page = min((int) $filters['page'], max(1, (int) ceil($total / $perPage)));
            $offset = ($page - 1) * $perPage;

            $stmt = $this->db->prepare(
                "SELECT
                    u.id,
                    u.email,
                    u.name,
                    u.avatar,
                    u.status,
                    u.reset_requested,
                    DATE_FORMAT(u.reset_requested_at, '%Y-%m-%d %H:%i') AS reset_requested_at,
                    DATE_FORMAT(u.created, '%Y-%m-%d %H:%i') AS created
                 FROM users u
                 {$where}
                 ORDER BY u.created DESC, u.id DESC
                 LIMIT :limit OFFSET :offset"
            );
            foreach ($parameters as $key => $value) {
                $stmt->bindValue($key, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
            }
            $stmt->bindValue('limit', $perPage, PDO::PARAM_INT);
            $stmt->bindValue('offset', $offset, PDO::PARAM_INT);
            $stmt->execute();
            $rows = $stmt->fetchAll();
            $this->commit();
        } catch (Throwable $error) {
            $this->rollBack();
            throw $error;
        }

        $items = [];
        foreach ($rows as $row) {
            $rawAvatar = trim((string) ($row['avatar'] ?? ''));
            $avatarUrl = $rawAvatar !== '' && is_safe_avatar_filename($rawAvatar)
                ? format_user_avatar_url($rawAvatar)
                : null;
            $items[] = [
                'id' => (int) $row['id'],
                'email' => (string) $row['email'],
                'name' => (string) $row['name'],
                'avatar_url' => $avatarUrl,
                'status' => (int) $row['status'],
                'reset_requested' => (int) $row['reset_requested'],
                'reset_requested_at' => $row['reset_requested_at'] !== null ? (string) $row['reset_requested_at'] : null,
                'created' => (string) $row['created'],
            ];
        }

        return [
            'items' => $items,
            'total' => $total,
            'page' => $page,
            'per_page' => $perPage,
        ];
    }

    public function findByIdForUpdate(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, email, name, avatar, status, reset_requested FROM users WHERE id = :id LIMIT 1 FOR UPDATE'
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    public function updateStatusConditionally(int $id, int $expectedStatus, int $nextStatus): int
    {
        $stmt = $this->db->prepare(
            'UPDATE users
             SET session_version = session_version + :revoke, status = :next_status
             WHERE id = :id AND status = :expected_status'
        );
        $stmt->bindValue('revoke', (int) ($nextStatus === 2), PDO::PARAM_INT);
        $stmt->bindValue('next_status', $nextStatus, PDO::PARAM_INT);
        $stmt->bindValue('id', $id, PDO::PARAM_INT);
        $stmt->bindValue('expected_status', $expectedStatus, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->rowCount();
    }

    public function hasCustomersForUpdate(int $userId): bool
    {
        $stmt = $this->db->prepare(
            'SELECT 1 FROM customers WHERE user_id = :user_id LIMIT 1 FOR UPDATE'
        );
        $stmt->bindValue('user_id', $userId, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchColumn() !== false;
    }

    public function isAvatarReferenced(string $filename): bool
    {
        $stmt = $this->db->prepare('SELECT 1 FROM users WHERE avatar = ? LIMIT 1');
        $stmt->execute([$filename]);
        return $stmt->fetchColumn() !== false;
    }

    public function deleteUserRow(int $id): int
    {
        $stmt = $this->db->prepare('DELETE FROM users WHERE id = :id');
        $stmt->bindValue('id', $id, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->rowCount();
    }

    public function applyPasswordReset(int $id, string $passwordHash): int
    {
        $stmt = $this->db->prepare(
            'UPDATE users SET password = :password, reset_requested = 0 WHERE id = :id AND reset_requested = 1'
        );
        $stmt->bindValue('password', $passwordHash, PDO::PARAM_STR);
        $stmt->bindValue('id', $id, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->rowCount();
    }
}
