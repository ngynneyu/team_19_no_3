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

    public function searchForUser(int $userId, string $customer, string $product): array
    {
        $sql = 'SELECT o.id, o.order_code, o.customer_id, c.code AS customer_code, c.name AS customer_name,
                       o.order_date, o.product_name, o.quantity, o.unit_price,
                       o.total_amount, o.payment_status, o.paid_amount
                FROM orders o
                JOIN customers c ON c.id = o.customer_id AND c.user_id = o.user_id
                WHERE o.user_id = :user_id';
        $params = ['user_id' => $userId];

        if ($customer !== '') {
            $sql .= " AND (c.code LIKE :code ESCAPE '!' OR c.name LIKE :name ESCAPE '!')";
            $pattern = self::pattern($customer);
            $params += ['code' => $pattern, 'name' => $pattern];
        }
        if ($product !== '') {
            $sql .= " AND o.product_name LIKE :product ESCAPE '!'";
            $params['product'] = self::pattern($product);
        }

        $statement = $this->db->prepare($sql . ' ORDER BY o.order_date DESC, o.id DESC');
        $statement->execute($params);
        return $statement->fetchAll();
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
            quantity, unit_price, total_amount, payment_status, paid_amount, note
            FROM orders WHERE user_id = ? AND id = ?' . ($lock ? ' FOR UPDATE' : ''));
        $query->execute([$userId, $id]);
        return $query->fetch() ?: throw new ApiException(404, 'Không tìm thấy đơn hàng.');
    }

    public function update(int $userId, int $id, array $values): array
    {
        $this->db->beginTransaction();
        try {
            // Same lock order as creation, then re-read the target under lock.
            $this->lockParticipants($userId, $values['customer_id']);
            $order = $this->forEdit($userId, $id, true);
            $update = $this->db->prepare('UPDATE orders SET customer_id = :customer_id,
                order_date = :order_date, product_name = :product_name, quantity = :quantity,
                unit_price = :unit_price, total_amount = :total_amount, payment_status = :payment_status,
                paid_amount = :paid_amount, note = :note WHERE id = :id AND user_id = :user_id');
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
