<?php
declare(strict_types=1);

class AuthModel
{
    private PDO $db;

    public function __construct(PDO $db)
    {
        $this->db = $db;
    }

    public function findUserByEmail(string $email): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, email, password, name, avatar, status, session_version, last_login FROM users WHERE email = :email LIMIT 1'
        );
        $stmt->execute(['email' => $email]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    public function updateUserLastLogin(int $userId, string $loggedInAt): void
    {
        $stmt = $this->db->prepare(
            'UPDATE users SET last_login = :last_login WHERE id = :id'
        );
        $stmt->execute([
            'last_login' => $loggedInAt,
            'id' => $userId,
        ]);
    }

    public function findActiveAdminByLoginId(string $loginId): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, login_id, password, actived_flag FROM admins WHERE login_id = :login_id AND actived_flag = 1 LIMIT 1'
        );
        $stmt->execute(['login_id' => $loginId]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }
}
