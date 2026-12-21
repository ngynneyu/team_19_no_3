<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../common/csrf.php';
require_once __DIR__ . '/customer-input.php';
require_once __DIR__ . '/../model/customer.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    $method = require_method(['GET', 'POST']);
    $pdo = db();
    $user = require_user_auth($pdo);

    if ($method === 'GET') {
        $formId = bin2hex(random_bytes(16));
        $forms = array_slice($_SESSION['customer_registration_forms'] ?? [], -19, null, true);
        $forms[$formId] = [];
        $_SESSION['customer_registration_forms'] = $forms;
        json_response(true, 'Đã mở biểu mẫu.', ['csrf_token' => csrf_token(), 'form_id' => $formId]);
    }

    require_csrf_token();
    $body = read_json_body();
    $formId = $body['form_id'] ?? null;
    if (!is_string($formId) || !isset($_SESSION['customer_registration_forms'][$formId])) {
        throw new ApiException(409, 'Biểu mẫu đã hết hiệu lực. Vui lòng mở lại biểu mẫu.', ['reason' => 'form_expired']);
    }
    $action = $body['action'] ?? null;
    if (!in_array($action, ['validate', 'create'], true)) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['action' => 'Thao tác không hợp lệ.']);
    }

    $customers = new CustomerModel($pdo);
    $userId = (int) $user['id'];
    $values = customer_input($body);
    $receipt = $_SESSION['customer_registration_forms'][$formId];
    if ($receipt !== []) {
        if ($action === 'create' && $receipt['input'] === $values) {
            json_response(true, 'Bạn đã đăng ký thành công khách hàng.', $receipt['result'], 201);
        }
        throw new ApiException(409, 'Biểu mẫu này đã được lưu. Vui lòng mở biểu mẫu mới.', ['reason' => 'form_expired']);
    }
    if ($action === 'validate') {
        $customers->validateRegistration($userId, $values);
        json_response(true, 'Thông tin hợp lệ.', $values);
    }
    // The session lock also serializes repeated submissions of the same form.
    $result = $customers->register($userId, $values);
    $_SESSION['customer_registration_forms'][$formId] = ['input' => $values, 'result' => $result];
    json_response(true, 'Bạn đã đăng ký thành công khách hàng.', $result, 201);
}
