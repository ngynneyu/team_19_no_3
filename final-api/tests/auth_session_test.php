<?php
declare(strict_types=1);

// Block any direct HTTP access when final-api is served as document root.
if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Forbidden: CLI test script only.';
    exit;
}

if (getenv('CRM_RUN_DB_TESTS') !== '1') {
    fwrite(STDERR, "Refusing to run DB-mutating test suite without CRM_RUN_DB_TESTS=1.\n");
    exit(1);
}

require_once __DIR__ . '/../app/common/api.php';
require_once __DIR__ . '/../app/common/db.php';
require_once __DIR__ . '/../app/common/session.php';

$baseUrl = 'http://127.0.0.1:8000/app/controller/';
$guardProbeRel = 'app/controller/_test_user_guard_probe.php';
$guardProbePath = __DIR__ . '/../' . $guardProbeRel;

function httpRequest(string $method, string $url, ?array $json = null, array &$cookieJar = [], string $origin = 'http://localhost:5173'): array
{
    $headers = [
        'Accept: application/json',
        'Origin: ' . $origin,
    ];
    if ($cookieJar !== []) {
        $pairs = [];
        foreach ($cookieJar as $k => $v) {
            $pairs[] = $k . '=' . $v;
        }
        $headers[] = 'Cookie: ' . implode('; ', $pairs);
    }

    $content = '';
    if ($json !== null) {
        $headers[] = 'Content-Type: application/json';
        $content = json_encode($json, JSON_UNESCAPED_UNICODE);
    }

    $ctx = stream_context_create([
        'http' => [
            'method' => $method,
            'header' => implode("\r\n", $headers) . "\r\n",
            'content' => $content,
            'ignore_errors' => true,
            'protocol_version' => 1.1,
        ],
    ]);

    $bodyText = file_get_contents($url, false, $ctx);
    if ($bodyText === false) {
        throw new RuntimeException('HTTP request failed: ' . $method . ' ' . $url);
    }

    $respHeaders = function_exists('http_get_last_response_headers')
        ? (http_get_last_response_headers() ?? [])
        : [];
    $rawHeaders = implode("\r\n", $respHeaders);
    $status = 0;
    if (isset($respHeaders[0]) && preg_match('/\s(\d{3})\s/', $respHeaders[0], $m)) {
        $status = (int) $m[1];
    }

    foreach ($respHeaders as $line) {
        if (stripos($line, 'Set-Cookie:') === 0) {
            $cookiePart = trim(explode(';', substr($line, 11))[0]);
            if (str_contains($cookiePart, '=')) {
                [$ck, $cv] = explode('=', $cookiePart, 2);
                if ($cv === '' || str_contains($line, 'Expires=Thu, 01 Jan 1970')) {
                    unset($cookieJar[$ck]);
                } else {
                    $cookieJar[$ck] = $cv;
                }
            }
        }
    }

    $body = $bodyText !== '' ? json_decode($bodyText, true) : null;
    return ['status' => $status, 'headers' => $rawHeaders, 'body' => $body, 'raw' => $bodyText];
}

function assertTrue(bool $cond, string $msg): void
{
    if (!$cond) {
        throw new RuntimeException('ASSERTION FAILED: ' . $msg);
    }
}

$pdo = db();
$origUser1 = $pdo->query("SELECT status, last_login FROM users WHERE id = 1")->fetch();
$origUser2 = $pdo->query("SELECT status, last_login FROM users WHERE id = 2")->fetch();
$origAdmin1 = $pdo->query("SELECT actived_flag FROM admins WHERE id = 1")->fetch();
assertTrue($origUser1 !== false && $origUser2 !== false && $origAdmin1 !== false, 'Expected seed fixtures user 1, user 2, and admin 1');

$collisionEmail = 'dup.check@test.local';
$userHash = (string) $pdo->query("SELECT password FROM users WHERE id = 1")->fetchColumn();
$adminHash = password_hash('AdminOnly@999', PASSWORD_DEFAULT);

try {
    // Write a temporary guard endpoint for real HTTP 403 testing; always removed in finally.
    file_put_contents($guardProbePath, <<<'PHP'
<?php
declare(strict_types=1);
require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
api_init();
require_method(['GET']);
$auth = require_user_auth(db());
json_response(true, 'OK', ['user_id' => (int) $auth['id']], 200);
PHP
    );

    // 1. Direct HTTP access to this test file must be blocked with 403.
    $cookies = [];
    $res = httpRequest('GET', 'http://127.0.0.1:8000/tests/auth_session_test.php', null, $cookies);
    assertTrue($res['status'] === 403, 'Direct HTTP access to auth_session_test.php must return 403');
    echo "[PASS] 1. Direct HTTP access to test runner blocked with HTTP 403\n";

    // 2. CORS OPTIONS preflight
    $res = httpRequest('OPTIONS', $baseUrl . 'login.php', null, $cookies);
    assertTrue($res['status'] === 204, 'OPTIONS should return 204');
    assertTrue(str_contains($res['headers'], 'Access-Control-Allow-Origin: http://localhost:5173'), 'Missing CORS origin header');
    assertTrue(str_contains($res['headers'], 'Access-Control-Allow-Credentials: true'), 'Missing CORS credentials header');
    echo "[PASS] 2. CORS OPTIONS preflight 204\n";

    // 3. Method not allowed
    $res = httpRequest('GET', $baseUrl . 'login.php', null, $cookies);
    assertTrue($res['status'] === 405 && $res['body']['code'] === 405, 'GET login.php should return 405');
    echo "[PASS] 3. GET login.php rejected with HTTP 405\n";

    // 4. Unauthenticated GET session.php -> 401
    $res = httpRequest('GET', $baseUrl . 'session.php', null, $cookies);
    assertTrue($res['status'] === 401 && $res['body']['message'] === 'Vui lòng đăng nhập lại.', 'Unauthenticated session.php should return 401');
    echo "[PASS] 4. Unauthenticated GET session.php returns HTTP 401\n";

    // 5. Validation errors -> 422
    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'abc', 'password' => '123'], $cookies);
    assertTrue($res['status'] === 422, 'Short identifier/password should return 422');
    assertTrue(isset($res['body']['errors']['identifier']) && isset($res['body']['errors']['password']), '422 must include field errors');
    echo "[PASS] 5. Validation error returns HTTP 422 with field errors\n";

    // 6. Wrong password for user & admin -> generic 401
    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'user01@example.test', 'password' => 'WrongPass123'], $cookies);
    assertTrue($res['status'] === 401 && $res['body']['message'] === 'Tài khoản hoặc mật khẩu không đúng.', 'Wrong user password should return 401');
    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'admin001', 'password' => 'WrongPass123'], $cookies);
    assertTrue($res['status'] === 401 && $res['body']['message'] === 'Tài khoản hoặc mật khẩu không đúng.', 'Wrong admin password should return 401');
    echo "[PASS] 6. Wrong credentials return generic HTTP 401\n";

    // 7. Pending user (status = 0) & Locked user (status = 2) -> 403
    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'user03.pending@example.test', 'password' => 'Test@123456'], $cookies);
    assertTrue($res['status'] === 403 && $res['body']['message'] === 'Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email.', 'Pending user should return 403');
    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'user04.locked@example.test', 'password' => 'Test@123456'], $cookies);
    assertTrue($res['status'] === 403 && $res['body']['message'] === 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.', 'Locked user should return 403');
    echo "[PASS] 7. Pending (status=0) and locked (status=2) users return HTTP 403\n";

    // 8. Disabled admin (actived_flag = 0) -> 401
    $pdo->exec("UPDATE admins SET actived_flag = 0 WHERE id = 1");
    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'admin001', 'password' => 'Test@123456'], $cookies);
    assertTrue($res['status'] === 401 && $res['body']['message'] === 'Tài khoản hoặc mật khẩu không đúng.', 'Disabled admin should return 401');
    $pdo->exec("UPDATE admins SET actived_flag = 1 WHERE id = 1");
    echo "[PASS] 8. Disabled admin (actived_flag=0) rejected with HTTP 401\n";

    // 9. Collision check: identical identifier in users & admins; wrong user password must NOT fall back to admin
    $pdo->prepare("DELETE FROM users WHERE email = :e")->execute(['e' => $collisionEmail]);
    $pdo->prepare("DELETE FROM admins WHERE login_id = :l")->execute(['l' => $collisionEmail]);
    $pdo->prepare("INSERT INTO users (email, password, name, avatar, status) VALUES (:e, :p, 'Collision User', '', 1)")
        ->execute(['e' => $collisionEmail, 'p' => $userHash]);
    $pdo->prepare("INSERT INTO admins (login_id, password, actived_flag) VALUES (:l, :p, 1)")
        ->execute(['l' => $collisionEmail, 'p' => $adminHash]);

    $cookies = [];
    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $collisionEmail, 'password' => 'AdminOnly@999'], $cookies);
    assertTrue($res['status'] === 401 && $res['body']['message'] === 'Tài khoản hoặc mật khẩu không đúng.', 'Matching user with wrong password must stop at 401 and never log in as admin');
    $resSess = httpRequest('GET', $baseUrl . 'session.php', null, $cookies);
    assertTrue($resSess['status'] === 401, 'No session should be created when user password fails');
    $pdo->prepare("DELETE FROM users WHERE email = :e")->execute(['e' => $collisionEmail]);
    $pdo->prepare("DELETE FROM admins WHERE login_id = :l")->execute(['l' => $collisionEmail]);
    echo "[PASS] 9. User priority & collision guard prevent admin fallback on wrong user password\n";

    // 10. Session ID rotation + Active User 1 login + GET session.php + last_login update
    $cookies = ['CRM_SID' => 'preloginfixedsessionid001'];
    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'user01@example.test', 'password' => 'Test@123456'], $cookies);
    assertTrue($res['status'] === 200 && $res['body']['data']['role'] === 'user' && $res['body']['data']['name'] === 'Nguyễn Văn An', 'User 1 login failed');
    assertTrue(($cookies['CRM_SID'] ?? '') !== '' && $cookies['CRM_SID'] !== 'preloginfixedsessionid001', 'CRM_SID must rotate on login');
    $newLastLogin1 = $pdo->query("SELECT last_login FROM users WHERE id = 1")->fetchColumn();
    assertTrue($newLastLogin1 !== $origUser1['last_login'], 'User 1 last_login must update');

    $resSess = httpRequest('GET', $baseUrl . 'session.php', null, $cookies);
    assertTrue($resSess['status'] === 200 && $resSess['body']['data']['name'] === 'Nguyễn Văn An', 'GET session.php for user 1 failed');
    echo "[PASS] 10. Active User 1 login rotates CRM_SID, updates last_login, and persists session\n";

    // 11. Active User 2 login + independent last_login update
    $cookiesUser2 = [];
    $res2 = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'user02@example.test', 'password' => 'Test@123456'], $cookiesUser2);
    assertTrue($res2['status'] === 200 && $res2['body']['data']['role'] === 'user' && $res2['body']['data']['name'] === 'Trần Thị Bình', 'User 2 login failed');
    $newLastLogin2 = $pdo->query("SELECT last_login FROM users WHERE id = 2")->fetchColumn();
    assertTrue($newLastLogin2 !== $origUser2['last_login'], 'User 2 last_login must update');
    echo "[PASS] 11. Second active User (user02) login succeeds & updates its own last_login\n";

    // 12. Mid-session status change to locked immediately invalidates session (401 on session.php, 403 on guard)
    $pdo->exec("UPDATE users SET status = 2 WHERE id = 1");
    $res = httpRequest('GET', $baseUrl . 'session.php', null, $cookies);
    assertTrue($res['status'] === 401, 'Locked user mid-session must return 401 on session.php');
    $pdo->exec("UPDATE users SET status = 1 WHERE id = 1");
    echo "[PASS] 12. Mid-session status change to locked immediately invalidates session\n";

    // 13. HTTP guard check without session -> 403 session_required
    $anonCookies = [];
    $resGuardAnon = httpRequest('GET', $baseUrl . '_test_user_guard_probe.php', null, $anonCookies);
    assertTrue($resGuardAnon['status'] === 403 && ($resGuardAnon['body']['errors']['reason'] ?? '') === 'session_required', 'Guard without session must return 403 session_required');
    echo "[PASS] 13. HTTP guard blocks unauthenticated request with 403 (session_required)\n";

    // 14. Admin login + GET session.php + HTTP guard wrong_role -> 403 wrong_role
    $adminCookies = ['CRM_SID' => 'preadminfixedsessionid001'];
    $resAdmin = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'admin001', 'password' => 'Test@123456'], $adminCookies);
    assertTrue($resAdmin['status'] === 200 && $resAdmin['body']['data']['role'] === 'admin' && $resAdmin['body']['data']['login_id'] === 'admin001', 'Admin login failed');
    assertTrue(($adminCookies['CRM_SID'] ?? '') !== '' && $adminCookies['CRM_SID'] !== 'preadminfixedsessionid001', 'Admin CRM_SID must rotate on login');

    $resAdminSess = httpRequest('GET', $baseUrl . 'session.php', null, $adminCookies);
    assertTrue($resAdminSess['status'] === 200 && $resAdminSess['body']['data']['role'] === 'admin', 'GET session.php for admin failed');

    $resGuardWrongRole = httpRequest('GET', $baseUrl . '_test_user_guard_probe.php', null, $adminCookies);
    assertTrue($resGuardWrongRole['status'] === 403 && ($resGuardWrongRole['body']['errors']['reason'] ?? '') === 'wrong_role', 'Guard with admin session must return 403 wrong_role');
    echo "[PASS] 14. Admin login rotates CRM_SID and HTTP user guard blocks admin with 403 (wrong_role)\n";

    // 15. HTTP guard check with active User session -> 200 with user_id from session
    $resGuardUser = httpRequest('GET', $baseUrl . '_test_user_guard_probe.php', null, $cookiesUser2);
    assertTrue($resGuardUser['status'] === 200 && ($resGuardUser['body']['data']['user_id'] ?? 0) === 2, 'Guard with active user 2 session must pass and return user_id=2');
    echo "[PASS] 15. HTTP user guard passes active User session and resolves user_id from session\n";

    echo "\nALL 15 INTEGRATION TESTS PASSED!\n";
} finally {
    if (file_exists($guardProbePath)) {
        unlink($guardProbePath);
    }
    $pdo->prepare("DELETE FROM users WHERE email = :e")->execute(['e' => $collisionEmail]);
    $pdo->prepare("DELETE FROM admins WHERE login_id = :l")->execute(['l' => $collisionEmail]);

    $stmt1 = $pdo->prepare("UPDATE users SET status = :st, last_login = :ll WHERE id = 1");
    $stmt1->execute(['st' => (int) $origUser1['status'], 'll' => $origUser1['last_login']]);

    $stmt2 = $pdo->prepare("UPDATE users SET status = :st, last_login = :ll WHERE id = 2");
    $stmt2->execute(['st' => (int) $origUser2['status'], 'll' => $origUser2['last_login']]);

    $stmtA = $pdo->prepare("UPDATE admins SET actived_flag = :af WHERE id = 1");
    $stmtA->execute(['af' => (int) $origAdmin1['actived_flag']]);
}
