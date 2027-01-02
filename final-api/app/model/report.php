<?php
declare(strict_types=1);

final class ReportModel
{
    public function __construct(private PDO $db)
    {
    }

    public function forUser(int $userId, array $period): array
    {
        // All aggregates and the ranking must see the same InnoDB snapshot.
        $this->db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
        $this->db->beginTransaction();
        try {
            $data = $this->snapshot($userId, $period);
            $this->db->commit();
            return $data;
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    private function rows(string $sql, array $params): array
    {
        $query = $this->db->prepare($sql);
        $query->execute($params);
        return $query->fetchAll(PDO::FETCH_ASSOC);
    }

    private function snapshot(int $userId, array $period): array
    {
        ['months' => $months, 'start' => $start, 'end' => $end, 'previous' => $previous] = $period;
        $range = [$userId, $start, $end];
        $customers = $this->rows('SELECT
                COUNT(CASE WHEN created < ? THEN 1 END) AS opening,
                COUNT(CASE WHEN created < ? THEN 1 END) AS total_customers,
                COUNT(CASE WHEN created >= ? AND created < ? THEN 1 END) AS new_customers,
                COUNT(CASE WHEN created >= ? AND created < ? THEN 1 END) AS previous_new,
                COUNT(CASE WHEN converted_at >= ? AND converted_at < ? THEN 1 END) AS converted
            FROM customers WHERE user_id = ?',
            [$start, $end, $start, $end, $previous, $start, $start, $end, $userId])[0];

        $valid = ' FROM orders o WHERE o.user_id = ? AND o.order_date >= ? AND o.order_date < ?
                   AND o.payment_status <> 4';
        $totals = 'SELECT COUNT(*) AS orders, COALESCE(SUM(o.total_amount), 0) AS revenue,
                          COALESCE(SUM(o.paid_amount), 0) AS paid';
        $current = $this->rows($totals . $valid, $range)[0];
        $prior = $this->rows($totals . $valid, [$userId, $previous, $start])[0];
        $debt = $this->rows('SELECT COUNT(*) AS debt_count, COALESCE(SUM(total_amount - paid_amount), 0) AS debt
            FROM orders WHERE user_id = ? AND payment_status IN (1, 2)', [$userId])[0];

        $kpi = [
            'total_customers' => (int) $customers['total_customers'],
            'new_customers' => (int) $customers['new_customers'],
            'converted' => (int) $customers['converted'],
            'orders' => (int) $current['orders'],
            'revenue' => self::integer($current['revenue']),
            'paid' => self::integer($current['paid']),
            'debt' => self::integer($debt['debt']),
            'debt_count' => (int) $debt['debt_count'],
        ];
        $kpi['conversion'] = self::percent($kpi['converted'], $kpi['new_customers']);
        $kpi['average'] = self::average($kpi['revenue'], $kpi['orders']);
        $opening = (int) $customers['opening'];
        $bases = [
            'total_customers' => $opening,
            'new_customers' => (int) $customers['previous_new'],
            'revenue' => self::integer($prior['revenue']),
            'orders' => (int) $prior['orders'],
        ];
        foreach ($bases as $key => $base) {
            $kpi['change_direction'][$key] = $base ? ($kpi[$key] <=> $base) : null;
            $kpi['change'][$key] = self::percent($kpi[$key] - $base, $base);
        }

        $series = [];
        foreach (['new_customers' => 'created', 'converted' => 'converted_at'] as $key => $date) {
            $rows = $this->rows("SELECT DATE_FORMAT($date, '%Y-%m') AS ym, COUNT(*) AS n
                FROM customers WHERE user_id = ? AND $date >= ? AND $date < ? GROUP BY ym", $range);
            $series[$key] = array_column($rows, 'n', 'ym');
        }
        $rows = $this->rows($totals . ", DATE_FORMAT(o.order_date, '%Y-%m') AS ym" . $valid . ' GROUP BY ym', $range);
        foreach (['orders', 'revenue', 'paid'] as $key) {
            $series[$key] = array_column($rows, $key, 'ym');
        }

        $data = compact('months');
        $running = $opening;
        foreach ($months as $month) {
            foreach ($series as $key => $values) {
                $data[$key][] = self::integer($values[$month] ?? 0);
            }
            $running += (int) ($series['new_customers'][$month] ?? 0);
            $data['total_customers'][] = $running;
        }
        foreach ($series as $key => $_) {
            if (array_sum($data[$key]) !== $kpi[$key]) {
                throw new LogicException("Inconsistent monthly series: $key");
            }
        }
        if ($running !== $kpi['total_customers']) {
            throw new LogicException('Inconsistent closing customer count');
        }

        $top = $this->rows('SELECT c.id, c.code, c.name, COUNT(*) AS orders, SUM(o.total_amount) AS revenue
            FROM orders o JOIN customers c ON c.id = o.customer_id AND c.user_id = o.user_id
            WHERE o.user_id = ? AND o.order_date >= ? AND o.order_date < ? AND o.payment_status <> 4
            GROUP BY c.id, c.code, c.name ORDER BY revenue DESC, c.id ASC LIMIT 5', $range);
        foreach ($top as $i => $row) {
            $amount = self::integer($row['revenue']);
            $top[$i]['id'] = (int) $row['id'];
            $top[$i]['orders'] = (int) $row['orders'];
            $top[$i]['revenue'] = self::jsonAmount($amount);
            $top[$i]['share'] = self::percent($amount, $kpi['revenue']);
        }
        foreach (['revenue', 'paid'] as $key) {
            $data[$key] = array_map(self::jsonAmount(...), $data[$key]);
        }
        foreach (['revenue', 'paid', 'debt'] as $key) {
            $kpi[$key] = self::jsonAmount($kpi[$key]);
        }
        return $data + ['kpi' => $kpi, 'top_customers' => $top];
    }

    // SUM(DECIMAL) is a string in PDO. Reject overflow instead of saturating an int.
    private static function integer(int|string $value): int
    {
        if ((string) (int) $value !== (string) $value) {
            throw new OverflowException('Invalid integer aggregate');
        }
        return (int) $value;
    }

    private static function jsonAmount(int $value): int|string
    {
        return $value > 9007199254740991 ? (string) $value : $value;
    }

    public static function average(int $revenue, int $orders): ?int
    {
        if (!$orders) {
            return null;
        }
        $rem = $revenue % $orders;
        return intdiv($revenue, $orders) + (int) ($rem >= $orders - $rem);
    }

    public static function percent(int $value, int $base): float|string|null
    {
        if (!$base) {
            return null;
        }
        // Three fractional digits give tenths of a percent. Divide each digit
        // without multiplying a potentially 64-bit remainder by 10.
        $magnitude = abs($value);
        $whole = intdiv($magnitude, $base);
        $remainder = $magnitude % $base;
        $fraction = 0;
        for ($place = 0; $place < 3; $place++) {
            $fraction *= 10;
            $step = $remainder;
            $remainder = 0;
            for ($i = 0; $i < 10; $i++) {
                if ($remainder >= $base - $step) {
                    $remainder -= $base - $step;
                    $fraction++;
                } else {
                    $remainder += $step;
                }
            }
        }
        if ($remainder >= $base - $remainder) {
            $fraction++;
        }
        // Carry before concatenating. Even the whole percent can exceed PHP_INT_MAX.
        if ($fraction === 1000) {
            $whole++;
            $fraction = 0;
        }
        if ($whole >= 1000000000000) {
            return ($value < 0 ? '-' : '') . $whole . sprintf('%02d.%d', intdiv($fraction, 10), $fraction % 10);
        }
        $result = $whole * 100 + $fraction / 10;
        return $value < 0 && $result != 0 ? -$result : $result;
    }
}
