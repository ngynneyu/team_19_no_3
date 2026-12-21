<?php
declare(strict_types=1);

final class CustomerActivityModel
{
    private const NEWEST = 'a.activity_at DESC, a.id DESC';

    public function __construct(private PDO $pdo)
    {
    }

    public function history(int $userId, int $customerId): array
    {
        // One snapshot for both cards and every row, including an empty history.
        $stmt = $this->pdo->prepare(
            'SELECT c.code, c.name, c.next_contact_at AS appointment,
                    a.id, a.activity_type, a.activity_at, a.content, a.next_contact_at
             FROM customers c
             LEFT JOIN customer_activities a ON a.user_id = c.user_id AND a.customer_id = c.id
             WHERE c.user_id = ? AND c.id = ?
             ORDER BY ' . self::NEWEST
        );
        $stmt->execute([$userId, $customerId]);
        $row = $stmt->fetch();
        if (!$row) {
            throw new ApiException(404, 'Không tìm thấy khách hàng.');
        }
        $data = [
            'customer_id' => $customerId,
            'code' => $row['code'],
            'name' => $row['name'],
            'last_activity_at' => $row['activity_at'],
            'next_contact_at' => $row['appointment'],
            'items' => [],
        ];
        while ($row && $row['id'] !== null) {
            unset($row['code'], $row['name'], $row['appointment']);
            $data['items'][] = $row;
            $row = $stmt->fetch();
        }
        return $data;
    }

    public function add(int $userId, int $customerId, array $activity): void
    {
        $this->change($userId, $customerId, function () use ($userId, $customerId, $activity) {
            $stmt = $this->pdo->prepare(
                'INSERT INTO customer_activities
                 (user_id, customer_id, activity_type, activity_at, content, next_contact_at)
                 VALUES (?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([
                $userId, $customerId, $activity['activity_type'], $activity['activity_at'],
                $activity['content'], $activity['next_contact_at'],
            ]);
        });
    }

    public function remove(int $userId, int $customerId, int $id): void
    {
        $this->change($userId, $customerId, function () use ($userId, $customerId, $id) {
            $stmt = $this->pdo->prepare(
                'DELETE FROM customer_activities WHERE user_id = ? AND customer_id = ? AND id = ?'
            );
            $stmt->execute([$userId, $customerId, $id]);
            if ($stmt->rowCount() !== 1) {
                throw new ApiException(404, 'Không tìm thấy lịch sử chăm sóc.', ['reason' => 'activity_missing']);
            }
        });
    }

    private function change(int $userId, int $customerId, callable $write): void
    {
        $this->pdo->beginTransaction();
        try {
            // Serialize even the first two inserts when there is no history to lock.
            $lock = $this->pdo->prepare('SELECT id FROM customers WHERE user_id = ? AND id = ? FOR UPDATE');
            $lock->execute([$userId, $customerId]);
            if (!$lock->fetchColumn()) {
                throw new ApiException(404, 'Không tìm thấy khách hàng.');
            }
            $write();
            // The scalar subquery yields NULL for both no row and a latest row without a date.
            $update = $this->pdo->prepare(
                'UPDATE customers SET next_contact_at = (
                    SELECT a.next_contact_at FROM customer_activities a
                    WHERE a.user_id = ? AND a.customer_id = ?
                    ORDER BY ' . self::NEWEST . ' LIMIT 1
                 ) WHERE user_id = ? AND id = ?'
            );
            $update->execute([$userId, $customerId, $userId, $customerId]);
            $this->pdo->commit();
        } catch (Throwable $error) {
            try {
                if ($this->pdo->inTransaction()) {
                    $this->pdo->rollBack();
                }
            } catch (Throwable) {
                // A disconnected database may also reject rollback. Preserve the first error.
            }
            throw $error;
        }
    }
}
