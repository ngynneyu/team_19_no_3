<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['GET']);
    $auth = require_session_auth(db());
    // The session lock serializes this DB read with the profile read-back.
    // Keep only the last completed check. An unrelated tab can only force a retry.
    $check = $_GET['profile_check'] ?? null;
    if ($auth['role'] === 'user' && is_string($check) && preg_match('/^[0-9-]{1,64}$/D', $check)) {
        $_SESSION['profile_check'] = $check;
    }
    json_response(true, 'OK', public_session_payload($auth), 200);
}
