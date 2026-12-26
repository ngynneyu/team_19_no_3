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

if ($method === 'GET' && !isset($_GET['form_id'])) {
    $customers = $orders->customersForUser($userId);
    $selected = $_GET['customer_id'] ?? null;
    if ($selected !== null && !in_array($selected, array_map('strval', array_column($customers, 'id')), true)) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['customer_id' => 'Khách hàng không hợp lệ.']);
    }
    open_order_form([
        'customers' => $customers, 'customer_id' => $selected, 'today' => date('Y-m-d'),
    ], $userId);
}

handle_order_form($method, $orders, $userId);
