<?php
declare(strict_types=1);

class CustomerModel
{
    public function __construct(private PDO $db)
    {
    }

    public function searchForUser(int $userId, string $keyword): array
    {
        $sql = 'SELECT id, code, name, customer_type, email, phone
                FROM customers
                WHERE user_id = :user_id';
        $parameters = ['user_id' => $userId];

        if ($keyword !== '') {
            $pattern = '%' . strtr($keyword, ['!' => '!!', '%' => '!%', '_' => '!_']) . '%';
            $sql .= " AND (
                        code LIKE :code ESCAPE '!'
                        OR name LIKE :name ESCAPE '!'
                        OR email LIKE :email ESCAPE '!'
                        OR phone LIKE :phone ESCAPE '!'
                    )";
            $parameters += ['code' => $pattern, 'name' => $pattern, 'email' => $pattern, 'phone' => $pattern];
        }

        $statement = $this->db->prepare($sql . ' ORDER BY id DESC');
        $statement->execute($parameters);

        return $statement->fetchAll();
    }

    public function validateRegistration(int $userId, array $values): void
    {
        $errors = $this->registrationConflicts($userId, $values);
        if ($errors === [] && $values['email'] === null && $values['phone'] === null && $values['facebook_url'] === null) {
            $errors['contact'] = 'Hãy nhập ít nhất một thông tin liên hệ (email, số điện thoại hoặc Facebook).';
        }
        if ($errors !== []) {
            throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', $errors);
        }
    }

    private function registrationConflicts(int $userId, array $values): array
    {
        $errors = [];
        // These identifiers are fixed column names. Values always use bound parameters.
        foreach (['code' => '', 'email' => 'Email', 'phone' => 'Số điện thoại'] as $field => $label) {
            if ($values[$field] === null) {
                continue;
            }
            $statement = $this->db->prepare("SELECT code, name FROM customers WHERE user_id = :owner AND $field = :value");
            $statement->execute(['owner' => $userId, 'value' => $values[$field]]);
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
            // Serializes registrations for this owner even when they use different PHP sessions.
            $owner = $this->db->prepare('SELECT id FROM users WHERE id = :owner AND status = 1 FOR UPDATE');
            $owner->execute(['owner' => $userId]);
            if ($owner->fetchColumn() === false) {
                throw new ApiException(403, 'Vui lòng đăng nhập lại.', ['reason' => 'session_required']);
            }
            $this->validateRegistration($userId, $values);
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
                $this->validateRegistration($userId, $values);
                throw new ApiException(409, 'Mã tự sinh vừa thay đổi. Vui lòng thử đăng ký lại.');
            }
            throw $error;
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
