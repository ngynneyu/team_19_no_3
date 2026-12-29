<?php
declare(strict_types=1);

require_once __DIR__ . '/order-input.php';

// Keep separate per-session histories so opening one screen cannot evict the other's receipts.
function open_order_form(array $data, int $userId, ?int $orderId = null): never
{
    $key = $orderId === null ? 'order_forms' : 'order_edits';
    $formId = bin2hex(random_bytes(16));
    $forms = array_slice($_SESSION[$key] ?? [], -19, null, true);
    $forms[$formId] = $orderId === null ? [] : [
        'user_id' => $userId, 'id' => $orderId, 'original' => $data['order'],
    ];
    if ($orderId !== null) {
        // Keep concurrency metadata in the session, outside the public form contract.
        unset($data['order']['updated'], $data['order']['edit_version']);
    }
    $_SESSION[$key] = $forms;
    json_response(true, 'Đã mở biểu mẫu.', $data + [
        'form_id' => $formId, 'csrf_token' => csrf_token(),
    ]);
}

// GET refreshes the token only. POST validates, saves once or returns the saved receipt.
function handle_order_form(string $method, OrderModel $orders, int $userId, ?int $orderId = null): never
{
    if ($method === 'POST') {
        require_csrf_token();
    }
    $body = $method === 'GET' ? $_GET : read_json_body();
    $editing = $orderId !== null;
    $key = $editing ? 'order_edits' : 'order_forms';
    $formId = $body['form_id'] ?? null;
    $saved = is_string($formId) ? ($_SESSION[$key][$formId] ?? null) : null;
    // Create forms belong to the login session. Edit forms also bind the owner and order ID.
    $matches = $saved !== null && (!$editing || ($saved['user_id'] === $userId && $saved['id'] === $orderId));
    $completed = $matches && isset($saved['result']);

    // A deleted order still has a receipt. Pending edits and mismatched IDs need a live owner check.
    if ($editing && !$completed) {
        $current = $orders->forEdit($userId, $orderId);
    }
    if (!$matches) {
        throw new ApiException(409, 'Biểu mẫu đã hết hiệu lực. Vui lòng mở lại biểu mẫu.');
    }
    if ($method === 'GET') {
        json_response(true, 'Đã kiểm tra biểu mẫu.', ['csrf_token' => csrf_token()]);
    }

    $action = $body['action'] ?? null;
    $saveAction = $editing ? 'update' : 'create';
    if (!in_array($action, ['validate', $saveAction], true)) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['action' => 'Thao tác không hợp lệ.']);
    }

    // Keep the session lock through commit and receipt storage, even on client disconnect.
    ignore_user_abort(true);
    $form = &$_SESSION[$key][$formId];
    $values = order_input($body, fn(int $customer) => ($editing && $completed) || $orders->hasCustomer($userId, $customer));
    if ($completed) {
        if ($action !== $saveAction || $values !== $form['values']) {
            throw new ApiException(409, 'Biểu mẫu này đã được lưu.');
        }
    } elseif ($action === 'validate') {
        if ($editing) {
            OrderModel::assertUnchanged($current, $form['original'] ?? null);
        }
        $form['values'] = $values;
        json_response(true, 'Thông tin hợp lệ.', $values);
    } else {
        if (($form['values'] ?? null) !== $values) {
            throw new ApiException(409, 'Vui lòng xác nhận lại thông tin đơn hàng.', ['reason' => 'confirmation_changed']);
        }
        $form['result'] = $editing
            ? $orders->update($userId, $orderId, $values, $form['original'] ?? null)
            : $orders->create($userId, $values);
    }
    if ($editing) {
        json_response(true, 'Bạn đã cập nhật thành công đơn hàng.', $form['result']);
    }
    json_response(true, 'Bạn đã đăng ký thành công đơn hàng.', $form['result'], 201);
}
