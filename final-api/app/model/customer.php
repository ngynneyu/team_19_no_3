<?php
declare(strict_types=1);

class CustomerModel
{
    public function __construct(private PDO $db)
    {
    }

    public function searchForUser(int $userId, array $filters, string $today): array
    {
        $where = 'WHERE user_id = :user_id';
        $parameters = ['user_id' => $userId];
        $keyword = $filters['keyword'];
        if ($keyword !== '') {
            $pattern = '%' . strtr($keyword, ['!' => '!!', '%' => '!%', '_' => '!_']) . '%';
            $where .= " AND (
                        code LIKE :code ESCAPE '!'
                        OR name LIKE :name ESCAPE '!'
                        OR email LIKE :email ESCAPE '!'
                        OR phone LIKE :phone ESCAPE '!'
                    )";
            $parameters += ['code' => $pattern, 'name' => $pattern, 'email' => $pattern, 'phone' => $pattern];
        }
        if ($filters['types'] !== []) {
            $placeholders = [];
            foreach ($filters['types'] as $index => $type) {
                $key = 'type' . $index;
                $placeholders[] = ':' . $key;
                $parameters[$key] = $type;
            }
            $where .= ' AND customer_type IN (' . implode(', ', $placeholders) . ')';
        }
        if (isset($filters['created_from'])) {
            $where .= ' AND created >= :created_from';
            $parameters['created_from'] = $filters['created_from'] . ' 00:00:00';
        }
        if (isset($filters['created_to'])) {
            $where .= ' AND created <= :created_to';
            $parameters['created_to'] = $filters['created_to'] . ' 23:59:59';
        }
        if ($filters['needs_care']) {
            $where .= ' AND next_contact_at <= :care_until';
            $parameters['care_until'] = $today . ' 23:59:59';
        }

        $perPage = $filters['per_page'];
        $this->db->beginTransaction();
        try {
            $count = $this->db->prepare("SELECT COUNT(*) FROM customers $where");
            $count->execute($parameters);
            $total = (int) $count->fetchColumn();
            $page = min($filters['page'], max(1, (int) ceil($total / $perPage)));
            $statement = $this->db->prepare(
                "WITH customer_page AS (
                    SELECT user_id, id, code, name, customer_type, email, phone, facebook_url, next_contact_at
                    FROM customers $where ORDER BY id DESC LIMIT :limit OFFSET :offset
                 ), order_totals AS (
                    SELECT o.user_id, o.customer_id, COUNT(*) AS order_count, SUM(o.total_amount) AS revenue
                    FROM orders o
                    INNER JOIN customer_page p ON p.user_id = o.user_id AND p.id = o.customer_id
                    WHERE o.payment_status <> 4
                    GROUP BY o.user_id, o.customer_id
                 )
                 SELECT p.id, p.code, p.name, p.customer_type, p.email, p.phone, p.facebook_url, p.next_contact_at,
                        COALESCE(t.order_count, 0) AS order_count, COALESCE(t.revenue, 0) AS revenue
                 FROM customer_page p
                 LEFT JOIN order_totals t ON t.user_id = p.user_id AND t.customer_id = p.id
                 ORDER BY p.id DESC"
            );
            foreach ($parameters as $name => $value) {
                $statement->bindValue($name, $value);
            }
            $statement->bindValue('limit', $perPage, PDO::PARAM_INT);
            $statement->bindValue('offset', ($page - 1) * $perPage, PDO::PARAM_INT);
            $statement->execute();
            $items = $statement->fetchAll();
            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }

        return ['items' => $items, 'total' => $total, 'page' => $page, 'per_page' => $perPage, 'today' => $today];
    }

    public function delete(int $userId, int $id): void
    {
        $this->db->beginTransaction();
        try {
            $this->lockActiveOwner($userId);
            // Order creation and activity edits also lock this customer before writing.
            $this->findForEdit($userId, $id, true);
            $orders = $this->db->prepare('SELECT 1 FROM orders WHERE user_id = ? AND customer_id = ? LIMIT 1 FOR UPDATE');
            $orders->execute([$userId, $id]);
            if ($orders->fetchColumn() !== false) {
                throw new ApiException(409, 'Khách hàng đã có đơn hàng, không thể xóa.');
            }

            $history = $this->db->prepare('DELETE FROM customer_activities WHERE user_id = ? AND customer_id = ?');
            $history->execute([$userId, $id]);
            $customer = $this->db->prepare('DELETE FROM customers WHERE user_id = ? AND id = ?');
            $customer->execute([$userId, $id]);
            if ($customer->rowCount() !== 1) {
                throw new ApiException(404, 'Không tìm thấy khách hàng.');
            }
            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    public function detail(int $userId, int $id): array
    {
        // Use the same read snapshot for the customer, totals and order rows.
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare(
                'SELECT id, code, name, customer_type, email, phone, facebook_url, note, created, converted_at
                 FROM customers WHERE user_id = ? AND id = ?'
            );
            $query->execute([$userId, $id]);
            $customer = $query->fetch();
            if ($customer === false) {
                throw new ApiException(404, 'Không tìm thấy khách hàng.');
            }

            // Keep care history on its own query so it cannot multiply the amounts.
            $query = $this->db->prepare(
                'SELECT order_count, revenue, paid, revenue - paid AS outstanding
                 FROM (
                    SELECT COUNT(CASE WHEN payment_status <> 4 THEN 1 END) AS order_count,
                           COALESCE(SUM(CASE WHEN payment_status <> 4 THEN total_amount ELSE 0 END), 0) AS revenue,
                           COALESCE(SUM(paid_amount), 0) AS paid
                    FROM orders WHERE user_id = ? AND customer_id = ?
                 ) AS totals'
            );
            $query->execute([$userId, $id]);
            $totals = $query->fetch();
            $query = $this->db->prepare(
                'SELECT id, order_code, order_date, product_name, quantity, total_amount, paid_amount, payment_status
                 FROM orders WHERE user_id = ? AND customer_id = ?
                 ORDER BY order_date DESC, id DESC'
            );
            $query->execute([$userId, $id]);
            $orders = $query->fetchAll();
            $this->db->commit();
            return ['customer' => $customer, 'totals' => $totals, 'orders' => $orders];
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    public function findForEdit(int $userId, int $id, bool $lock = false): array
    {
        $statement = $this->db->prepare(
            'SELECT code, name, customer_type, email, phone, facebook_url, note
             FROM customers WHERE id = :id AND user_id = :owner' . ($lock ? ' FOR UPDATE' : '')
        );
        $statement->execute(['id' => $id, 'owner' => $userId]);
        $customer = $statement->fetch();
        if ($customer === false) {
            throw new ApiException(404, 'Không tìm thấy khách hàng.');
        }
        return $customer;
    }

    public function validateCustomer(int $userId, array $values, ?int $exceptId = null): void
    {
        $errors = $this->conflicts($userId, $values, $exceptId);
        if ($errors === [] && $values['email'] === null && $values['phone'] === null && $values['facebook_url'] === null) {
            $errors['contact'] = 'Hãy nhập ít nhất một thông tin liên hệ (email, số điện thoại hoặc Facebook).';
        }
        if ($errors !== []) {
            throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', $errors);
        }
    }

    private function conflicts(int $userId, array $values, ?int $exceptId): array
    {
        $errors = [];
        // These identifiers are fixed column names. Values always use bound parameters.
        foreach (['code' => '', 'email' => 'Email', 'phone' => 'Số điện thoại'] as $field => $label) {
            if ($values[$field] === null) {
                continue;
            }
            $sql = "SELECT code, name FROM customers WHERE user_id = :owner AND $field = :value";
            $parameters = ['owner' => $userId, 'value' => $values[$field]];
            if ($exceptId !== null) {
                $sql .= ' AND id <> :except_id';
                $parameters['except_id'] = $exceptId;
            }
            $statement = $this->db->prepare($sql);
            $statement->execute($parameters);
            $customer = $statement->fetch();
            if ($customer !== false) {
                $errors[$field] = $field === 'code'
                    ? 'Mã khách hàng đã tồn tại.'
                    : "$label đã có ở khách hàng {$customer['code']} – {$customer['name']}.";
            }
        }
        return $errors;
    }

    public function register(int $userId, array $values): array
    {
        $this->db->beginTransaction();
        try {
            $this->lockActiveOwner($userId);
            $this->validateCustomer($userId, $values);
            $code = $values['code'] ?? $this->nextCode($userId);
            $statement = $this->db->prepare(
                'INSERT INTO customers (user_id, code, name, customer_type, email, phone, facebook_url, note, created, converted_at)
                 VALUES (:user_id, :code, :name, :customer_type, :email, :phone, :facebook_url, :note,
                         NOW(), CASE WHEN :type_for_conversion = 2 THEN NOW() ELSE NULL END)'
            );
            $statement->execute(array_replace($values, [
                'user_id' => $userId,
                'code' => $code,
                'type_for_conversion' => $values['customer_type'],
            ]));
            $result = ['id' => (int) $this->db->lastInsertId(), 'code' => $code];
            $this->db->commit();
            return $result;
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            if ($error instanceof PDOException && ($error->errorInfo[1] ?? null) === 1062) {
                $this->validateCustomer($userId, $values);
                throw new ApiException(409, 'Mã tự sinh vừa thay đổi. Vui lòng thử đăng ký lại.');
            }
            throw $error;
        }
    }

    public function update(int $userId, int $id, array $values): array
    {
        $this->db->beginTransaction();
        try {
            $this->lockActiveOwner($userId);
            $this->findForEdit($userId, $id, true);
            $this->validateCustomer($userId, $values, $id);

            $statement = $this->db->prepare(
                'UPDATE customers
                 SET code = :code, name = :name, email = :email,
                     phone = :phone, facebook_url = :facebook_url, note = :note,
                     converted_at = CASE
                         WHEN :type_for_conversion = 1 THEN NULL
                         WHEN customer_type = 1 THEN COALESCE(converted_at, NOW())
                         ELSE converted_at
                     END,
                     customer_type = :customer_type
                 WHERE id = :id AND user_id = :owner'
            );
            $statement->execute($values + ['id' => $id, 'owner' => $userId, 'type_for_conversion' => $values['customer_type']]);
            $this->db->commit();
            return ['id' => $id, 'code' => $values['code']];
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            if ($error instanceof PDOException && ($error->errorInfo[1] ?? null) === 1062) {
                $this->validateCustomer($userId, $values, $id);
                throw new ApiException(409, 'Dữ liệu khách hàng vừa thay đổi. Vui lòng thử cập nhật lại.');
            }
            throw $error;
        }
    }

    private function lockActiveOwner(int $userId): void
    {
        // Serialize registration and edits for the same owner across PHP sessions.
        $owner = $this->db->prepare('SELECT id FROM users WHERE id = :owner AND status = 1 FOR UPDATE');
        $owner->execute(['owner' => $userId]);
        if ($owner->fetchColumn() === false) {
            throw new ApiException(403, 'Vui lòng đăng nhập lại.', ['reason' => 'session_required']);
        }
    }

    private function nextCode(int $userId): string
    {
        $statement = $this->db->prepare(
            "SELECT MAX(CAST(SUBSTRING(code, 3) AS UNSIGNED))
             FROM customers
             WHERE user_id = :owner AND CONVERT(code USING utf8mb4) COLLATE utf8mb4_bin REGEXP '^KH[0-9]{5}$'"
        );
        $statement->execute(['owner' => $userId]);
        $next = (int) $statement->fetchColumn() + 1;
        if ($next > 99999) {
            throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', [
                'code' => 'Đã hết mã tự sinh. Hãy nhập mã khách hàng.',
            ]);
        }
        return sprintf('KH%05d', $next);
    }
}
