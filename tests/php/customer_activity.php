<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/../../final-api/app/controller/customer_activity.php';

date_default_timezone_set('Asia/Ho_Chi_Minh');
$valid = [
    'activity_type' => 1,
    'activity_at' => '2024-02-29 10:00:00',
    'content' => str_repeat('Đ', 1000),
    'next_contact_at' => '2024-02-29 10:00:01',
];

foreach ([1, 2, 3, 4, 5] as $type) {
    $input = ['activity_type' => $type] + $valid;
    if (validate_activity($input) !== $input) {
        throw new RuntimeException("Sai dữ liệu loại $type");
    }
}
foreach ([null, ''] as $empty) {
    if (validate_activity(['next_contact_at' => $empty] + $valid)['next_contact_at'] !== null) {
        throw new RuntimeException('Hẹn trống phải là NULL');
    }
}

$invalid = [
    'activity_type' => [0, 6, true, '1e0', null, '1', 1.5, []],
    'content' => [" \n\t\u{00a0}", "\u{FEFF}", "\u{0085}\u{FEFF} \u{3000}", $valid['content'] . 'Đ', []],
    'activity_at' => [null, '2025-02-29 10:00:00', '2024-01-01', '2024-01-01 24:00:00', date('Y-m-d H:i:s', time() + 3600)],
    'next_contact_at' => ['2024-02-29 09:59:59', $valid['activity_at'], 'sai', false],
];
$count = 7;
foreach ($invalid as $field => $values) {
    foreach ($values as $value) {
        try {
            validate_activity([$field => $value] + $valid);
        } catch (ApiException $e) {
            if ($e->status === 422 && array_keys($e->errors) === [$field]) {
                $count++;
                continue;
            }
            throw $e;
        }
        throw new RuntimeException("Thiếu lỗi $field");
    }
}
echo "OK $count cases\n";
