<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../model/order.php';
require_once __DIR__ . '/order-input.php';

api_init();
$method = require_method(['GET', 'POST']);
$userId = (int) require_user_auth(db())['id'];
$orders = new OrderModel(db());

if ($method === 'GET') {
    // Resume only a form owned by this session, including a saved receipt after a lost response.
    if (isset($_GET['form_id'])) {
        $id = $_GET['form_id'];
        if (!is_string($id) || !isset($_SESSION['order_forms'][$id])) {
            throw new ApiException(409, 'Biểu mẫu đã hết hiệu lực. Vui lòng mở lại biểu mẫu.');
        }
        header('Cache-Control: no-store');
        json_response(true, 'Đã kiểm tra biểu mẫu.', ['csrf_token' => csrf_token()]);
    }
    $customers = $orders->customersForUser($userId);
    $selected = $_GET['customer_id'] ?? null;
    if ($selected !== null && !in_array($selected, array_map('strval', array_column($customers, 'id')), true)) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['customer_id' => 'Khách hàng không hợp lệ.']);
    }
    $formId = bin2hex(random_bytes(16));
    $forms = array_slice($_SESSION['order_forms'] ?? [], -19, null, true);
    $forms[$formId] = [];
    $_SESSION['order_forms'] = $forms;
    json_response(true, 'Đã mở biểu mẫu.', [
        'customers' => $customers, 'customer_id' => $selected, 'today' => date('Y-m-d'),
        'form_id' => $formId, 'csrf_token' => csrf_token(),
    ]);
}

require_csrf_token();
$body = read_json_body();
$id = $body['form_id'] ?? null;
if (!is_string($id) || !isset($_SESSION['order_forms'][$id])) {
    throw new ApiException(409, 'Biểu mẫu đã hết hiệu lực. Vui lòng mở lại biểu mẫu.');
}
$action = $body['action'] ?? null;
if (!in_array($action, ['validate', 'create'], true)) {
    throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['action' => 'Thao tác không hợp lệ.']);
}

// Keep the PHP session lock through commit and receipt storage, including client disconnects.
ignore_user_abort(true);
$form = &$_SESSION['order_forms'][$id];
$values = order_input($body, fn(int $customer) => $orders->hasCustomer($userId, $customer));
if (isset($form['result'])) {
    if ($action !== 'create' || $values !== $form['values']) {
        throw new ApiException(409, 'Biểu mẫu này đã được lưu.');
    }
} elseif ($action === 'validate') {
    $form['values'] = $values;
    json_response(true, 'Thông tin hợp lệ.', $values);
} else {
    if (($form['values'] ?? null) !== $values) {
        throw new ApiException(409, 'Vui lòng xác nhận lại thông tin đơn hàng.', ['reason' => 'confirmation_changed']);
    }
    $form['result'] = $orders->create($userId, $values);
}
json_response(true, 'Bạn đã đăng ký thành công đơn hàng.', $form['result'], 201);
