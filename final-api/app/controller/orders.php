<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../model/order.php';

function order_keyword(array $query, string $field): string
{
    $value = $query[$field] ?? '';
    if (!is_string($value) || !mb_check_encoding($value, 'UTF-8') || mb_strlen($value, 'UTF-8') > 100) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', [
            $field => 'Từ khóa phải là chuỗi UTF-8 tối đa 100 ký tự.',
        ]);
    }
    return preg_replace('/^[\s\p{Z}]+|[\s\p{Z}]+$/u', '', $value);
}

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['GET']);

    $pdo = db();
    $account = require_user_auth($pdo);
    $orders = new OrderModel($pdo);
    $items = $orders->searchForUser(
        (int) $account['id'],
        order_keyword($_GET, 'customer'),
        order_keyword($_GET, 'product')
    );

    json_response(true, 'OK', ['items' => $items, 'total' => count($items)]);
}
