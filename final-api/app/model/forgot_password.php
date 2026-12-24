<?php
declare(strict_types=1);

class ForgotPasswordModel
{
    private PDO $db;

    public function __construct(PDO $db)
    {
        $this->db = $db;
    }

    /**
     * Mark reset_requested = 1 and refresh reset_requested_at = NOW() only for active users (status = 1).
     * Returns nothing so callers cannot leak account existence or status.
     */
    public function markResetRequestedIfActive(string $email): void
    {
        $stmt = $this->db->prepare(
            'UPDATE users SET reset_requested = 1, reset_requested_at = NOW() WHERE email = :email AND status = 1'
        );
        $stmt->execute(['email' => $email]);
    }
}
