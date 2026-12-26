<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/../model/customer.php';

function customer_list_filters(array $query): array
{
    $errors = [];
    if (isset($query['q'])) {
        try {
            $keyword = preg_replace('/^[\s\p{Z}]+|[\s\p{Z}]+$/u', '', search_keyword($query)) ?? '';
        } catch (ApiException $error) {
            $errors['q'] = 'Từ khóa không hợp lệ. Vui lòng nhập tối đa 100 ký tự.';
        }
    }
    $types = $query['types'] ?? [];
    if (!is_array($types) || !array_is_list($types) || count($types) > 2
        || array_filter($types, static fn($type) => !in_array($type, ['1', '2'], true)) !== []) {
        $errors['types'] = 'Hãy chọn Lead hoặc Khách hàng.';
    }
    $dates = [];
    foreach (['created_from', 'created_to'] as $field) {
        $value = $query[$field] ?? '';
        if ($value === '') {
            continue;
        }
        $date = is_string($value) && preg_match('/\A[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}\z/', $value)
            ? DateTimeImmutable::createFromFormat('!Y-m-d', $value) : false;
        if (!$date || $date->format('Y-m-d') !== $value) {
            $errors[$field] = 'Ngày tạo không hợp lệ.';
            continue;
        }
        $dates[$field] = $value;
    }
    if (isset($dates['created_from'], $dates['created_to']) && $dates['created_from'] > $dates['created_to']) {
        $errors['created_to'] = 'Ngày tạo từ phải trước hoặc bằng Ngày tạo đến.';
    }
    $needsCare = $query['needs_care'] ?? '';
    if (!in_array($needsCare, ['', '0', '1'], true)) {
        $errors['needs_care'] = 'Bộ lọc cần chăm sóc không hợp lệ.';
    }
    $page = filter_var($query['page'] ?? '1', FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 1000001]]);
    if ($page === false) {
        $errors['page'] = 'Trang không hợp lệ.';
    }
    $perPage = $query['per_page'] ?? '10';
    if (!in_array($perPage, ['10', '20'], true)) {
        $errors['per_page'] = 'Chỉ chọn 10 hoặc 20 dòng mỗi trang.';
    }
    if ($errors !== []) {
        throw new ApiException(422, 'Vui lòng kiểm tra bộ lọc.', $errors);
    }
    return $dates + [
        'keyword' => $keyword ?? '', 'types' => array_values(array_unique($types)), 'needs_care' => $needsCare === '1',
        'page' => $page, 'per_page' => (int) $perPage,
    ];
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    $method = require_method(['GET', 'DELETE']);

    $pdo = db();
    $account = require_user_auth($pdo);
    $customers = new CustomerModel($pdo);
    $userId = (int) $account['id'];
    if ($method === 'GET') {
        $today = date('Y-m-d');
        $results = $customers->searchForUser($userId, customer_list_filters($_GET), $today);
        json_response(true, 'Đã tải danh sách khách hàng.', $results);
    }

    require_csrf_token();
    $input = read_json_body();
    $id = $input['id'] ?? null;
    if ((!is_int($id) && !is_string($id)) || !preg_match('/\A[1-9][0-9]{0,9}\z/', (string) $id)
        || (int) $id > 2147483647) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['id' => 'ID khách hàng không hợp lệ.']);
    }
    $customers->delete($userId, (int) $id);
    json_response(true, 'Đã xóa khách hàng.');
}
