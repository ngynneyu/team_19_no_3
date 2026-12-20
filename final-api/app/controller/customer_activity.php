<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../model/customer_activity.php';

function activity_id(mixed $value, string $field): int
{
    if ((!is_int($value) && !is_string($value)) || !preg_match('/^[1-9][0-9]{0,9}$/D', (string) $value)
        || (int) $value > 2147483647) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', [$field => 'ID không hợp lệ.']);
    }
    return (int) $value;
}

function activity_time_valid(mixed $value): bool
{
    if (!is_string($value) || !preg_match('/^[1-9]\d{3}-\d\d-\d\d \d\d:\d\d:\d\d$/D', $value)) {
        return false;
    }
    $date = DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $value);
    return $date && $date->format('Y-m-d H:i:s') === $value;
}

function validate_activity(array $input): array
{
    $errors = [];
    $type = $input['activity_type'] ?? null;
    $time = $input['activity_at'] ?? '';
    $content = $input['content'] ?? '';
    $next = $input['next_contact_at'] ?? null;
    if ($next === '') {
        $next = null;
    }

    if (!in_array($type, [1, 2, 3, 4, 5], true)) {
        $errors['activity_type'] = 'Hãy chọn hình thức.';
    }
    if ($time === '') {
        $errors['activity_at'] = 'Hãy nhập thời gian.';
    } elseif (!activity_time_valid($time)) {
        $errors['activity_at'] = 'Thời gian không hợp lệ.';
    } elseif ($time > date('Y-m-d H:i:s')) {
        $errors['activity_at'] = 'Thời gian chăm sóc không được ở tương lai.';
    }
    if (!is_string($content) || !preg_match('/[^\p{White_Space}\x{FEFF}]/u', $content)) {
        $errors['content'] = 'Hãy nhập nội dung.';
    } elseif (mb_strlen($content, 'UTF-8') > 1000) {
        $errors['content'] = 'Không nhập quá 1000 ký tự.';
    }
    if ($next !== null) {
        if (!activity_time_valid($next)) {
            $errors['next_contact_at'] = 'Thời gian không hợp lệ.';
        } elseif (!isset($errors['activity_at']) && $next <= $time) {
            $errors['next_contact_at'] = 'Ngày hẹn phải sau thời gian chăm sóc.';
        }
    }
    if ($errors) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', $errors);
    }
    return [
        'activity_type' => $type, 'activity_at' => $time,
        'content' => $content, 'next_contact_at' => $next,
    ];
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    $method = require_method(['GET', 'POST', 'DELETE']);
    $userId = (int) require_user_auth(db())['id'];
    $model = new CustomerActivityModel(db());

    if ($method === 'GET' && ($_GET['clock_only'] ?? '') !== '1') {
        $data = $model->history($userId, activity_id($_GET['customer_id'] ?? null, 'customer_id'));
        $_SESSION['activity_csrf'] ??= bin2hex(random_bytes(32));
        $data['csrf_token'] = $_SESSION['activity_csrf'];
        $data['server_time'] = date('Y-m-d H:i:s');
        json_response(true, 'OK', $data);
    }

    if (!isset($_SESSION['activity_csrf'])
        || !hash_equals($_SESSION['activity_csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) {
        throw new ApiException(403, 'Vui lòng tải lại trang.', ['reason' => 'invalid_csrf']);
    }
    // A slow form may need a fresh timestamp from the same session, without reloading history.
    if ($method === 'GET') {
        json_response(true, 'OK', ['server_time' => date('Y-m-d H:i:s')]);
    }
    $input = read_json_body();
    $customerId = activity_id($input['customer_id'] ?? null, 'customer_id');
    if ($method === 'POST') {
        $model->add($userId, $customerId, validate_activity($input));
    } else {
        $model->remove($userId, $customerId, activity_id($input['id'] ?? null, 'id'));
    }
    json_response(true, 'OK');
}
