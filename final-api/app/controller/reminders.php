<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
require_once __DIR__ . '/../model/reminder.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['GET']);
    $pdo = db();
    $account = require_user_auth($pdo);
    $data = (new ReminderModel($pdo))->forUser((int) $account['id'], new DateTimeImmutable());
    $data['session_marker'] = public_session_payload($account)['session_marker'];
    json_response(true, 'OK', $data);
}
