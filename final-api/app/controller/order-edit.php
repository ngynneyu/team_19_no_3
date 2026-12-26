<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../model/order.php';
require_once __DIR__ . '/order-form.php';

api_init();
$method = require_method(['GET', 'POST']);
$userId = (int) require_user_auth(db())['id'];
$orders = new OrderModel(db());
header('Cache-Control: no-store');

$id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT, [
    'options' => ['min_range' => 1, 'max_range' => 2147483647],
]);
if (!$id) {
    throw new ApiException(404, 'Không tìm thấy đơn hàng.');
}
if ($method === 'GET' && !isset($_GET['form_id'])) {
    $order = $orders->forEdit($userId, $id);
    open_order_form([
        'customers' => $orders->customersForUser($userId), 'order' => $order,
    ], $userId, $id);
}

handle_order_form($method, $orders, $userId, $id);
