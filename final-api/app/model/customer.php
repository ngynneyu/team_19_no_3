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
}
