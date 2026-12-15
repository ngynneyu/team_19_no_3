<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/common.php';
require_once __DIR__ . '/../model/customer.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['GET']);

    $pdo = db();
    $account = require_user_auth($pdo);
    $keyword = preg_replace('/^[\s\p{Z}]+|[\s\p{Z}]+$/u', '', search_keyword($_GET)) ?? '';

    $customers = new CustomerModel($pdo);
    $items = $customers->searchForUser((int) $account['id'], $keyword);

    json_response(true, 'List loaded.', ['items' => $items, 'total' => count($items)]);
}
