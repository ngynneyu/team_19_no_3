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
header('Cache-Control: no-store');

$id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT, [
    'options' => ['min_range' => 1, 'max_range' => 2147483647],
]);
if (!$id) {
    throw new ApiException(404, 'Không tìm thấy đơn hàng.');
}
if ($method === 'POST') {
    require_csrf_token();
}
$body = $method === 'GET' ? $_GET : read_json_body();
$formId = $body['form_id'] ?? null;
$saved = is_string($formId) ? ($_SESSION['order_edits'][$formId] ?? null) : null;
$matches = ($saved['id'] ?? null) === $id && $saved['user_id'] === $userId;
// A completed update returns its session receipt even if the underlying rows are gone.
$replay = $method === 'POST' && $matches && isset($saved['result']);
if (!$replay) {
    $order = $orders->forEdit($userId, $id);
}
if ($method === 'GET' && !isset($_GET['form_id'])) {
    $formId = bin2hex(random_bytes(16));
    $forms = array_slice($_SESSION['order_edits'] ?? [], -19, null, true);
    $forms[$formId] = ['id' => $id, 'user_id' => $userId];
    $_SESSION['order_edits'] = $forms;
    json_response(true, 'Đã mở biểu mẫu.', [
        'customers' => $orders->customersForUser($userId), 'order' => $order,
        'form_id' => $formId, 'csrf_token' => csrf_token(),
    ]);
}

if (!$matches) {
    throw new ApiException(409, 'Biểu mẫu đã hết hiệu lực. Vui lòng mở lại biểu mẫu.');
}
if ($method === 'GET') {
    json_response(true, 'Đã kiểm tra biểu mẫu.', ['csrf_token' => csrf_token()]);
}
$action = $body['action'] ?? null;
if (!in_array($action, ['validate', 'update'], true)) {
    throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['action' => 'Thao tác không hợp lệ.']);
}

// Keep the PHP session lock through commit and receipt storage, including client disconnects.
ignore_user_abort(true);
$form = &$_SESSION['order_edits'][$formId];
// Replays must match every normalized field, including the previously authorized customer.
$values = order_input($body, fn(int $customer) => $replay || $orders->hasCustomer($userId, $customer));
if ($replay) {
    if ($action !== 'update' || $values !== $form['values']) {
        throw new ApiException(409, 'Biểu mẫu này đã được lưu.');
    }
} elseif ($action === 'validate') {
    $form['values'] = $values;
    json_response(true, 'Thông tin hợp lệ.', $values);
} else {
    if (($form['values'] ?? null) !== $values) {
        throw new ApiException(409, 'Vui lòng xác nhận lại thông tin đơn hàng.', ['reason' => 'confirmation_changed']);
    }
    $form['result'] = $orders->update($userId, $id, $values);
}
json_response(true, 'Bạn đã cập nhật thành công đơn hàng.', $form['result']);
