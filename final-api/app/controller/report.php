<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../model/report.php';

function report_period(array $query, DateTimeImmutable $now): array
{
    $errors = [];
    foreach (['from' => 'từ', 'to' => 'đến'] as $field => $label) {
        $month = $query[$field] ?? '';
        if ($month === '') {
            $errors[$field] = "Hãy chọn $label tháng.";
        } elseif (!is_string($month) || !preg_match('/\A[1-9][0-9]{3}-(0[1-9]|1[0-2])\z/', $month)) {
            $errors[$field] = 'Tháng không hợp lệ. Vui lòng dùng dạng YYYY-MM.';
        }
    }
    $zone = new DateTimeZone('Asia/Ho_Chi_Minh');
    if (!$errors) {
        $from = $query['from'];
        $to = $query['to'];
        $count = 12 * ((int) substr($to, 0, 4) - (int) substr($from, 0, 4))
            + (int) substr($to, 5) - (int) substr($from, 5) + 1;
        if ($count < 1) {
            $errors['from'] = 'Từ tháng phải trước hoặc bằng Đến tháng.';
        }
        if ($to > $now->setTimezone($zone)->format('Y-m')) {
            $errors['to'] = 'Không chọn tháng trong tương lai.';
        } elseif ($count > 24) {
            $errors['to'] = 'Chỉ xem tối đa 24 tháng.';
        }
    }
    if ($errors) {
        throw new ApiException(422, 'Vui lòng kiểm tra kỳ báo cáo.', $errors);
    }

    $start = new DateTimeImmutable($from . '-01', $zone);
    $months = [];
    $end = $start;
    for ($i = 0; $i < $count; $i++) {
        $months[] = $end->format('Y-m');
        $end = $end->modify('+1 month');
    }
    return [
        'months' => $months,
        'previous' => $start->modify("-$count months")->format('Y-m-d'),
        'start' => $start->format('Y-m-d'),
        'end' => $end->format('Y-m-d'),
    ];
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['GET']);
    $pdo = db();
    $account = require_user_auth($pdo);
    $period = report_period($_GET, new DateTimeImmutable());
    $data = (new ReportModel($pdo))->forUser((int) $account['id'], $period);
    json_response(true, 'OK', $data);
}
