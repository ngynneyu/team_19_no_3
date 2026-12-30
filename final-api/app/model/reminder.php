<?php
declare(strict_types=1);

final readonly class ReminderDay
{
    public string $serverTime;
    public string $today;
    public string $start;
    public string $end;

    public function __construct(DateTimeImmutable $instant)
    {
        $now = $instant->setTimezone(new DateTimeZone('Asia/Ho_Chi_Minh'));
        $this->serverTime = $now->format('Y-m-d H:i:s');
        $this->today = $now->format('Y-m-d');
        $this->start = $this->today . ' 00:00:00';
        $this->end = $now->modify('+1 day')->format('Y-m-d 00:00:00');
    }

    public function daysOverdue(string $appointment): int
    {
        // Compare calendar dates only, not the elapsed time since the appointment.
        $date = new DateTimeImmutable(substr($appointment, 0, 10) . ' UTC');
        return $date->diff(new DateTimeImmutable($this->today . ' UTC'))->days;
    }
}

final class ReminderModel
{
    public function __construct(private PDO $db)
    {
    }

    public function forUser(int $userId, DateTimeImmutable $instant): array
    {
        $day = new ReminderDay($instant);
        $due = 'FROM customers c
                WHERE c.user_id = :uid AND c.next_contact_at IS NOT NULL AND c.next_contact_at < :end';
        $dueParams = ['uid' => $userId, 'end' => $day->end];
        $unpaid = 'FROM orders o
                   JOIN customers c ON c.id = o.customer_id AND c.user_id = o.user_id
                   WHERE o.user_id = :uid AND o.payment_status IN (1, 2)';

        // An edit in No9 or No13 must not change the rows between the counts and the lists.
        $this->db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare("SELECT COUNT(*) AS due_count,
                COUNT(CASE WHEN c.next_contact_at < :start THEN 1 END) AS overdue_count
                $due");
            $query->execute($dueParams + ['start' => $day->start]);
            $counts = $query->fetch();

            $query = $this->db->prepare("SELECT c.id, c.code, c.name, c.next_contact_at,
                (SELECT a.activity_type FROM customer_activities a
                 WHERE a.user_id = c.user_id AND a.customer_id = c.id
                 ORDER BY a.activity_at DESC, a.id DESC LIMIT 1) AS activity_type
                $due ORDER BY c.next_contact_at ASC, c.id ASC LIMIT 10");
            $query->execute($dueParams);
            $customers = $query->fetchAll();

            $query = $this->db->prepare("SELECT COUNT(*) AS debt_count,
                COALESCE(SUM(o.total_amount - o.paid_amount), 0) AS debt
                $unpaid");
            $query->execute(['uid' => $userId]);
            $totals = $query->fetch();

            $query = $this->db->prepare("SELECT o.id, o.order_code, o.customer_id, c.name AS customer_name,
                o.order_date, o.total_amount, o.total_amount - o.paid_amount AS remaining
                $unpaid ORDER BY o.order_date ASC, o.id ASC LIMIT 10");
            $query->execute(['uid' => $userId]);
            $orders = $query->fetchAll();
            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }

        foreach ($customers as $index => $customer) {
            $customers[$index]['days'] = $day->daysOverdue($customer['next_contact_at']);
        }
        return [
            'today' => $day->today,
            'server_time' => $day->serverTime,
            'due_count' => (int) $counts['due_count'],
            'overdue_count' => (int) $counts['overdue_count'],
            'debt_count' => (int) $totals['debt_count'],
            'debt' => (string) $totals['debt'],
            'customers' => $customers,
            'orders' => $orders,
        ];
    }
}
