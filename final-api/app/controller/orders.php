<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/../model/order.php';

function order_list_filters(array $query): array
{
    $errors = [];
    $filters = [];
    foreach (['customer', 'product'] as $field) {
        try {
            $value = search_keyword(['q' => $query[$field] ?? '']);
            $filters[$field] = preg_replace('/^[\s\p{Z}]+|[\s\p{Z}]+$/u', '', $value);
        } catch (ApiException) {
            $errors[$field] = 'Từ khóa phải là chuỗi UTF-8 tối đa 100 ký tự.';
        }
    }

    $statuses = $query['payment_status'] ?? [];
    if (!is_array($statuses) || !array_is_list($statuses)
        || array_filter($statuses, static fn($s) => !in_array($s, ['1', '2', '3', '4'], true))) {
        $errors['payment_status'] = 'Hãy chọn trạng thái thanh toán từ 1 đến 4.';
    } else {
        $filters['payment_status'] = array_values(array_unique($statuses));
    }

    foreach (['order_date_from', 'order_date_to'] as $field) {
        $date = $query[$field] ?? '';
        if ($date === '') {
            continue;
        }
        if (!is_string($date) || !preg_match('/\A([1-9]\d{3})-(\d{2})-(\d{2})\z/', $date, $parts)
            || !checkdate((int) $parts[2], (int) $parts[3], (int) $parts[1])) {
            $errors[$field] = 'Ngày đặt không hợp lệ.';
        } else {
            $filters[$field] = $date;
        }
    }
    if (isset($filters['order_date_from'], $filters['order_date_to'])
        && $filters['order_date_from'] > $filters['order_date_to']) {
        $errors['order_date_to'] = 'Ngày đặt từ phải trước hoặc bằng Ngày đặt đến.';
    }

    $size = $query['per_page'] ?? '10';
    if (!in_array($size, ['10', '20'], true)) {
        $errors['per_page'] = 'Chỉ chọn 10 hoặc 20 dòng mỗi trang.';
        $size = '10';
    }
    try {
        $paging = pagination_params(['page' => $query['page'] ?? 1, 'per_page' => $size]);
    } catch (ApiException) {
        $errors['page'] = 'Trang phải là số nguyên từ 1 đến 1.000.000.';
    }
    if ($errors) {
        throw new ApiException(422, 'Vui lòng kiểm tra bộ lọc.', $errors);
    }
    return $filters + ['page' => $paging['page'], 'per_page' => $paging['per_page']];
}

function order_delete_id(mixed $id): int
{
    if ((!is_int($id) && !is_string($id)) || !preg_match('/\A[1-9][0-9]{0,9}\z/', (string) $id)
        || (int) $id > 2147483647) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['id' => 'ID đơn hàng không hợp lệ.']);
    }
    return (int) $id;
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    $method = require_method(['GET', 'DELETE']);
    $pdo = db();
    $account = require_user_auth($pdo);
    $userId = (int) $account['id'];
    $orders = new OrderModel($pdo);

    if ($method === 'GET') {
        $page = $orders->searchForUser($userId, order_list_filters($_GET));
        $page['session_marker'] = public_session_payload($account)['session_marker'];
        json_response(true, 'OK', $page);
    }

    require_csrf_token();
    $body = read_json_body();
    // The list can outlive a login. The marker is a precondition, never an owner ID.
    if (array_key_exists('session_marker', $body)
        && $body['session_marker'] !== public_session_payload($account)['session_marker']) {
        throw new ApiException(409, 'Phiên đăng nhập đã thay đổi.', ['reason' => 'session_changed']);
    }
    $orders->delete($userId, order_delete_id($body['id'] ?? null));
    json_response(true, 'Đã xóa đơn hàng.');
}
