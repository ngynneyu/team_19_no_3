<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    exit;
}
require_once __DIR__ . '/../../final-api/app/controller/report.php';

$now = new DateTimeImmutable('2024-02-29 17:01:00 UTC'); // 01/03 in Vietnam.
$count = 0;
function same(mixed $expected, mixed $actual): void
{
    global $count;
    if ($expected !== $actual) {
        throw new RuntimeException(var_export([$expected, $actual], true));
    }
    $count++;
}

foreach ([
    [[], ['from', 'to']],
    [['to' => '2024-02'], ['from']],
    [['from' => '2024-02'], ['to']],
    [['from' => '', 'to' => ''], ['from', 'to']],
    [['from' => '2024-02', 'to' => '2024-01'], ['from']],
    [['from' => '2024-03', 'to' => '2024-04'], ['to']],
    [['from' => '2022-03', 'to' => '2024-03'], ['to']],
    ...array_map(fn($value) => [['from' => $value, 'to' => $value], ['from', 'to']],
        ['2023-00', '2023-13', '2024-2', '2024-02-01', '0000-01', "2024-02\n", ['2024-02'], 1, true]),
] as [$query, $keys]) {
    try {
        report_period($query, $now);
        throw new RuntimeException('Expected invalid period');
    } catch (ApiException $error) {
        same(422, $error->status);
        same($keys, array_keys($error->errors));
    }
}
foreach ([1 => '2024-03', 12 => '2023-04', 24 => '2022-04'] as $size => $start) {
    $period = report_period(['from' => $start, 'to' => '2024-03'], $now);
    same($size, count($period['months']));
    same($start . '-01', $period['start']);
    same('2024-04-01', $period['end']);
}
same([
    'months' => ['2023-12', '2024-01', '2024-02'],
    'previous' => '2023-09-01', 'start' => '2023-12-01', 'end' => '2024-03-01',
], report_period(['from' => '2023-12', 'to' => '2024-02'], $now));
same(null, ReportModel::average(0, 0));
same(250000, ReportModel::average(500000, 2));
same(11, ReportModel::average(21, 2));
// Half of an odd divisor lies between these consecutive remainders.
$half = intdiv(PHP_INT_MAX, 2);
same(0, ReportModel::average($half, PHP_INT_MAX));
same(1, ReportModel::average($half + 1, PHP_INT_MAX));
same(998999999001, ReportModel::average(9990998990009001, 10001));
same(null, ReportModel::percent(5, 0));
same(-16.7, ReportModel::percent(-100000, 600000));
same(0.0, ReportModel::percent(0, 400));
same(150.0, ReportModel::percent(3, 2));
same(8.3, ReportModel::percent(780000, 9360000));
same(50.0, ReportModel::percent(5004999999999999, 10000000000000000));
same(50.1, ReportModel::percent(5005000000000000, 10000000000000000));
same(-50.0, ReportModel::percent(-5004999999999999, 10000000000000000));
same(-50.1, ReportModel::percent(-5005000000000000, 10000000000000000));
same(100.0, ReportModel::percent(PHP_INT_MAX - 1, PHP_INT_MAX));
same('3333333333333166.7', ReportModel::percent(99999999999995, 3));
same('922337203685477580700.0', ReportModel::percent(PHP_INT_MAX, 1));
same('461168601842738790350.0', ReportModel::percent(PHP_INT_MAX, 2));
same('307445734561825860233.3', ReportModel::percent(PHP_INT_MAX, 3));
same(50.1, ReportModel::percent(5005000000000001, 10000000000000000));
same(0.0, ReportModel::percent(-1, 100001));
same(0.1, ReportModel::percent(50000, 100000000));
same(-0.1, ReportModel::percent(-50000, 100000000));
same(99999999999999.9, ReportModel::percent(999999999999999, 1000));
same('100000000000000.0', ReportModel::percent(1999999999999999, 2000));
same('100000000000000.1', ReportModel::percent(1000000000000001, 1000));
same('100000000000001.0', ReportModel::percent(1000000000000010, 1000));
same(0.0, ReportModel::percent(1, 100000));
same(0.0, ReportModel::percent(49999, 100000000));
same(-100.0, ReportModel::percent(-100000, 100000));
echo "No14 PHP: $count passed\n";
