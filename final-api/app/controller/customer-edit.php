<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/customer-input.php';
require_once __DIR__ . '/../model/customer.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    $method = require_method(['GET', 'POST', 'PUT']);
    $pdo = db();
    $userId = (int) require_user_auth($pdo)['id'];
    $customers = new CustomerModel($pdo);
    $id = $_GET['id'] ?? null;
    if (!is_string($id) || !preg_match('/\A[1-9][0-9]{0,9}\z/', $id) || (int) $id > 2147483647) {
        throw new ApiException(404, 'Không tìm thấy khách hàng.');
    }
    $id = (int) $id;

    if ($method === 'GET') {
        $fields = $customers->findForEdit($userId, $id);
        $formId = bin2hex(random_bytes(16));
        $forms = array_slice($_SESSION['customer_edit_forms'] ?? [], -19, null, true);
        $forms[$formId] = ['id' => $id, 'confirmed' => null, 'result' => null];
        $_SESSION['customer_edit_forms'] = $forms;
        json_response(true, 'Đã mở biểu mẫu.', [
            'form_id' => $formId, 'csrf_token' => csrf_token(), 'fields' => $fields,
        ]);
    }

    require_csrf_token();
    $customers->findForEdit($userId, $id);
    $body = read_json_body();
    $formId = $body['form_id'] ?? null;
    $form = is_string($formId) ? ($_SESSION['customer_edit_forms'][$formId] ?? null) : null;
    if ($form === null || $form['id'] !== $id) {
        throw new ApiException(409, 'Biểu mẫu đã hết hiệu lực. Vui lòng mở lại biểu mẫu.', ['reason' => 'form_expired']);
    }
    if (array_key_exists('id', $body) && $body['id'] !== $id && $body['id'] !== (string) $id) {
        throw new ApiException(404, 'Không tìm thấy khách hàng.');
    }

    if ($method === 'POST' && $form['result'] === null) {
        $_SESSION['customer_edit_forms'][$formId]['confirmed'] = null;
    }
    $values = customer_input($body, requireCode: true);
    if ($form['result'] !== null) {
        if ($method === 'PUT' && $form['confirmed'] === $values) {
            json_response(true, 'Bạn đã cập nhật thành công khách hàng.', $form['result']);
        }
        throw new ApiException(409, 'Biểu mẫu này đã được lưu. Vui lòng mở lại biểu mẫu.', ['reason' => 'form_expired']);
    }
    if ($method === 'POST') {
        $customers->validateCustomer($userId, $values, $id);
        $_SESSION['customer_edit_forms'][$formId]['confirmed'] = $values;
        json_response(true, 'Thông tin hợp lệ.', $values);
    }
    if ($form['confirmed'] !== $values) {
        // Return field errors even when a client submits directly to the write step.
        $customers->validateCustomer($userId, $values, $id);
        throw new ApiException(409, 'Vui lòng xác nhận thông tin trước khi cập nhật.', ['reason' => 'confirmation_required']);
    }
    // The session lock preserves the receipt for a repeated PUT of this form.
    $result = $customers->update($userId, $id, $values);
    $_SESSION['customer_edit_forms'][$formId]['result'] = $result;
    json_response(true, 'Bạn đã cập nhật thành công khách hàng.', $result);
}
