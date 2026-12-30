<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/../../final-api/app/model/reminder.php';

// A different process timezone must not move the Home cutoffs.
date_default_timezone_set('America/Los_Angeles');
$windows = [
    ['2026-12-31T16:59:59Z', '2026-12-31 23:59:59', '2026-12-31 00:00:00', '2027-01-01 00:00:00'],
    ['2026-12-31T17:00:00Z', '2027-01-01 00:00:00', '2027-01-01 00:00:00', '2027-01-02 00:00:00'],
    ['2024-02-29T12:00:00+07:00', '2024-02-29 12:00:00', '2024-02-29 00:00:00', '2024-03-01 00:00:00'],
    ['2026-04-30T15:30:00-07:00', '2026-05-01 05:30:00', '2026-05-01 00:00:00', '2026-05-02 00:00:00'],
];
foreach ($windows as [$instant, $serverTime, $start, $end]) {
    $day = new ReminderDay(new DateTimeImmutable($instant));
    if ([$day->serverTime, $day->start, $day->end] !== [$serverTime, $start, $end]) {
        throw new RuntimeException("Sai mốc giờ Việt Nam tại $instant");
    }
}
$appointments = [
    ['2027-01-01 00:01:00', '2026-12-31 23:59:00', 1],
    ['2027-01-01 00:01:00', '2027-01-01 00:00:00', 0],
    ['2027-01-01 00:01:00', '2027-01-01 23:59:59', 0],
    ['2027-01-01 00:01:00', '2026-12-01 07:00:00', 31],
    ['2024-03-01 00:00:00', '2024-02-28 23:59:59', 2],
];
foreach ($appointments as [$time, $appointment, $days]) {
    $day = new ReminderDay(new DateTimeImmutable($time . '+07:00'));
    if ($day->daysOverdue($appointment) !== $days) {
        throw new RuntimeException("Sai số ngày quá hạn cho hẹn $appointment tại $time");
    }
}
echo 'OK ' . count($windows) . ' reminder windows, ' . count($appointments) . " calendar differences\n";
