<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../model/customer.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['GET']);
    $pdo = db();
    $account = require_user_auth($pdo);
    $id = $_GET['id'] ?? null;
    if (!is_string($id) || !preg_match('/\A[1-9][0-9]{0,9}\z/', $id) || (int) $id > 2147483647) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['id' => 'ID khách hàng không hợp lệ.']);
    }
    $detail = (new CustomerModel($pdo))->detail((int) $account['id'], (int) $id);
    json_response(true, 'Đã tải chi tiết khách hàng.', $detail + ['today' => date('Y-m-d')]);
}
