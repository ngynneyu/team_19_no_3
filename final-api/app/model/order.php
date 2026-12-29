<?php
declare(strict_types=1);

class OrderModel
{
    public function __construct(private PDO $db)
    {
    }

    private static function pattern(string $keyword): string
    {
        return '%' . strtr($keyword, ['!' => '!!', '%' => '!%', '_' => '!_']) . '%';
    }

    private function conditions(int $userId, array $filters): array
    {
        $sql = ' FROM orders o
                JOIN customers c ON c.id = o.customer_id AND c.user_id = o.user_id
                WHERE o.user_id = :uid';
        $params = ['uid' => $userId];

        if ($filters['customer'] !== '') {
            $sql .= " AND (c.code LIKE :code ESCAPE '!' OR c.name LIKE :name ESCAPE '!')";
            $pattern = self::pattern($filters['customer']);
            $params += ['code' => $pattern, 'name' => $pattern];
        }
        if ($filters['product'] !== '') {
            $sql .= " AND o.product_name LIKE :product ESCAPE '!'";
            $params['product'] = self::pattern($filters['product']);
        }
        if ($filters['payment_status']) {
            $slots = [];
            foreach ($filters['payment_status'] as $i => $status) {
                $slots[] = ":status$i";
                $params["status$i"] = (int) $status;
            }
            $sql .= ' AND o.payment_status IN (' . implode(', ', $slots) . ')';
        }
        foreach (['order_date_from' => '>=', 'order_date_to' => '<='] as $field => $operator) {
            if (isset($filters[$field])) {
                $sql .= " AND o.order_date $operator :$field";
                $params[$field] = $filters[$field];
            }
        }
        return [$sql, $params];
    }

    public function searchForUser(int $userId, array $filters): array
    {
        [$from, $params] = $this->conditions($userId, $filters);
        $size = $filters['per_page'];
        // Both reads must see the same orders, even if the last row is deleted concurrently.
        $this->db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        $this->db->beginTransaction();
        try {
            $summary = $this->db->prepare("SELECT total, revenue, paid, revenue - paid AS outstanding
                FROM (SELECT COUNT(*) AS total,
                    COALESCE(SUM(CASE WHEN o.payment_status <> 4 THEN o.total_amount ELSE 0 END), 0) AS revenue,
                    COALESCE(SUM(o.paid_amount), 0) AS paid
                    $from) AS matched");
            $summary->execute($params);
            $row = $summary->fetch();
            $total = (int) $row['total'];
            $page = min($filters['page'], max(1, intdiv($total + $size - 1, $size)));

            $query = $this->db->prepare("SELECT o.id, o.order_code, o.customer_id, c.code AS customer_code,
                c.name AS customer_name, o.order_date, o.product_name, o.quantity, o.unit_price,
                o.total_amount, o.payment_status, o.paid_amount
                $from ORDER BY o.order_date DESC, o.id DESC LIMIT :size OFFSET :offset");
            foreach ($params as $key => $value) {
                $query->bindValue(":$key", $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
            }
            $query->bindValue(':size', $size, PDO::PARAM_INT);
            $query->bindValue(':offset', ($page - 1) * $size, PDO::PARAM_INT);
            $query->execute();
            $items = $query->fetchAll();
            $this->db->commit();
            return [
                'items' => $items, 'total' => $total, 'page' => $page, 'per_page' => $size,
                'totals' => [
                    'revenue' => (string) $row['revenue'], 'paid' => (string) $row['paid'],
                    'outstanding' => (string) $row['outstanding'],
                ],
            ];
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    public function delete(int $userId, int $id): void
    {
        $query = $this->db->prepare('DELETE FROM orders WHERE id = :id AND user_id = :uid');
        $query->execute(['id' => $id, 'uid' => $userId]);
        if ($query->rowCount() !== 1) {
            throw new ApiException(404, 'Không tìm thấy đơn hàng.');
        }
    }

    public function customersForUser(int $userId): array
    {
        $query = $this->db->prepare('SELECT id, code, name FROM customers WHERE user_id = ? ORDER BY name, id');
        $query->execute([$userId]);
        return $query->fetchAll();
    }

    public function hasCustomer(int $userId, int $customerId, bool $lock = false): bool
    {
        $query = $this->db->prepare('SELECT id FROM customers WHERE user_id = ? AND id = ?'
            . ($lock ? ' FOR UPDATE' : ''));
        $query->execute([$userId, $customerId]);
        return (bool) $query->fetchColumn();
    }

    public function create(int $userId, array $values): array
    {
        $this->db->beginTransaction();
        try {
            // Serialize allocation even when this user's order sequence is empty.
            $this->lockParticipants($userId, $values['customer_id']);
            $last = $this->db->prepare("SELECT MAX(order_code) FROM orders
                WHERE user_id = ? AND order_code REGEXP '^DH[0-9]{6}$'");
            $last->execute([$userId]);
            $next = 1 + (int) substr((string) $last->fetchColumn(), 2);
            if ($next > 999999) {
                throw new ApiException(409, 'Đã hết mã đơn hàng.');
            }
            $code = sprintf('DH%06d', $next);
            $insert = $this->db->prepare('INSERT INTO orders
                (user_id, order_code, customer_id, order_date, product_name, quantity, unit_price,
                 total_amount, payment_status, paid_amount, note)
                VALUES (:user_id, :order_code, :customer_id, :order_date, :product_name, :quantity, :unit_price,
                        :total_amount, :payment_status, :paid_amount, :note)');
            $insert->execute(['user_id' => $userId, 'order_code' => $code] + $values);
            $id = (int) $this->db->lastInsertId();
            $this->convertLead($userId, $values);
            $this->db->commit();
            return ['id' => $id, 'order_code' => $code];
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    private function lockParticipants(int $userId, int $customer): void
    {
        $owner = $this->db->prepare('SELECT id FROM users WHERE id = ? AND status = 1 FOR UPDATE');
        $owner->execute([$userId]);
        if (!$owner->fetchColumn()) {
            throw new ApiException(403, 'Vui lòng đăng nhập lại.', ['reason' => 'session_required']);
        }
        if (!$this->hasCustomer($userId, $customer, true)) {
            throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['customer_id' => 'Khách hàng không hợp lệ.']);
        }
    }

    private function convertLead(int $userId, array $values): void
    {
        if ($values['payment_status'] !== 4) {
            $convert = $this->db->prepare('UPDATE customers SET customer_type = 2,
                converted_at = COALESCE(converted_at, NOW())
                WHERE user_id = ? AND id = ? AND customer_type = 1');
            $convert->execute([$userId, $values['customer_id']]);
        }
    }

    public function forEdit(int $userId, int $id, bool $lock = false): array
    {
        $query = $this->db->prepare('SELECT id, order_code, customer_id, order_date, product_name,
            quantity, unit_price, total_amount, payment_status, paid_amount, note, updated, edit_version
            FROM orders WHERE user_id = ? AND id = ?' . ($lock ? ' FOR UPDATE' : ''));
        $query->execute([$userId, $id]);
        return $query->fetch() ?: throw new ApiException(404, 'Không tìm thấy đơn hàng.');
    }

    public static function assertUnchanged(array $current, ?array $original): void
    {
        if ($current !== $original) {
            throw new ApiException(409,
                'Đơn hàng đã thay đổi. Bản nháp chưa được lưu. Hãy sao chép nội dung cần giữ trước khi tải bản mới nhất.',
                ['reason' => 'order_changed']
            );
        }
    }

    public function update(int $userId, int $id, array $values, ?array $original): array
    {
        $this->db->beginTransaction();
        try {
            // Same lock order as creation, then re-read the target under lock.
            $this->lockParticipants($userId, $values['customer_id']);
            $order = $this->forEdit($userId, $id, true);
            // A successful preview does not protect against a later concurrent write.
            self::assertUnchanged($order, $original);
            $update = $this->db->prepare('UPDATE orders SET customer_id = :customer_id,
                order_date = :order_date, product_name = :product_name, quantity = :quantity,
                unit_price = :unit_price, total_amount = :total_amount, payment_status = :payment_status,
                paid_amount = :paid_amount, note = :note, edit_version = edit_version + 1
                WHERE id = :id AND user_id = :user_id');
            $update->execute(['id' => $id, 'user_id' => $userId] + $values);
            $this->convertLead($userId, $values);
            $this->db->commit();
            return ['id' => $id, 'order_code' => $order['order_code']];
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }
}
