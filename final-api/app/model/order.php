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
        $sql = 'SELECT o.id, o.order_code, c.code AS customer_code, c.name AS customer_name,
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
}
