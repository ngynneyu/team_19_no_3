<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/common/api.php';
require_once __DIR__ . '/../app/common/db.php';
require_once __DIR__ . '/../app/common/session.php';

start_app_session();

$baseUrl = 'http://127.0.0.1:8000/app/controller/';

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
$origUser1LastLogin = $pdo->query("SELECT last_login FROM users WHERE id = 1")->fetchColumn();

try {
    $cookies = [];
    $res = httpRequest('OPTIONS', $baseUrl . 'login.php', null, $cookies);
    assertTrue($res['status'] === 204, 'OPTIONS should return 204');
    assertTrue(str_contains($res['headers'], 'Access-Control-Allow-Origin: http://localhost:5173'), 'Missing CORS origin header');
    assertTrue(str_contains($res['headers'], 'Access-Control-Allow-Credentials: true'), 'Missing CORS credentials header');
    echo "[PASS] 1. CORS OPTIONS preflight 204\n";

    $res = httpRequest('GET', $baseUrl . 'login.php', null, $cookies);
    assertTrue($res['status'] === 405 && $res['body']['code'] === 405, 'GET login.php should return 405');
    echo "[PASS] 2. GET login.php rejected with HTTP 405\n";

    $res = httpRequest('GET', $baseUrl . 'session.php', null, $cookies);
    assertTrue($res['status'] === 401 && $res['body']['message'] === 'Vui lòng đăng nhập lại.', 'Unauthenticated session.php should return 401');
    echo "[PASS] 3. Unauthenticated GET session.php returns HTTP 401\n";

    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'abc', 'password' => '123'], $cookies);
    assertTrue($res['status'] === 422, 'Short identifier/password should return 422');
    assertTrue(isset($res['body']['errors']['identifier']) && isset($res['body']['errors']['password']), '422 must include field errors');
    echo "[PASS] 4. Validation error returns HTTP 422 with field errors\n";

    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'user01@example.test', 'password' => 'WrongPass123'], $cookies);
    assertTrue($res['status'] === 401 && $res['body']['message'] === 'Tài khoản hoặc mật khẩu không đúng.', 'Wrong user password should return 401');
    echo "[PASS] 5. Wrong user password returns generic HTTP 401\n";

    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'admin001', 'password' => 'WrongPass123'], $cookies);
    assertTrue($res['status'] === 401 && $res['body']['message'] === 'Tài khoản hoặc mật khẩu không đúng.', 'Wrong admin password should return 401');
    echo "[PASS] 6. Wrong admin password returns generic HTTP 401\n";

    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'user03.pending@example.test', 'password' => 'Test@123456'], $cookies);
    assertTrue($res['status'] === 403 && $res['body']['message'] === 'Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email.', 'Pending user should return 403');
    echo "[PASS] 7. Pending user (status=0) returns HTTP 403\n";

    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'user04.locked@example.test', 'password' => 'Test@123456'], $cookies);
    assertTrue($res['status'] === 403 && $res['body']['message'] === 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.', 'Locked user should return 403');
    echo "[PASS] 8. Locked user (status=2) returns HTTP 403\n";

    $cookies = [];
    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'user01@example.test', 'password' => 'Test@123456'], $cookies);
    assertTrue($res['status'] === 200 && $res['body']['success'] === true, 'Active user login should return 200');
    assertTrue($res['body']['data']['role'] === 'user' && $res['body']['data']['name'] === 'Nguyễn Văn An', 'User payload mismatch');
    assertTrue($res['body']['data']['avatar_url'] === null, 'Empty avatar should return null');
    assertTrue((bool) preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/', $res['body']['data']['last_login']), 'last_login format must be Y-m-d H:i');
    $newLastLogin = $pdo->query("SELECT last_login FROM users WHERE id = 1")->fetchColumn();
    assertTrue($newLastLogin !== $origUser1LastLogin, 'users.last_login must be updated on login');
    echo "[PASS] 9. Active user login returns HTTP 200 & updates users.last_login\n";

    $res = httpRequest('GET', $baseUrl . 'session.php', null, $cookies);
    assertTrue($res['status'] === 200 && $res['body']['data']['role'] === 'user' && $res['body']['data']['name'] === 'Nguyễn Văn An', 'GET session.php for user failed');
    echo "[PASS] 10. GET session.php returns active User session (HTTP 200)\n";

    $pdo->exec("UPDATE users SET status = 2 WHERE id = 1");
    $res = httpRequest('GET', $baseUrl . 'session.php', null, $cookies);
    assertTrue($res['status'] === 401, 'Locked user mid-session must be rejected with 401');
    $pdo->exec("UPDATE users SET status = 1 WHERE id = 1");
    echo "[PASS] 11. Mid-session status change to locked immediately invalidates session (HTTP 401)\n";

    $cookies = [];
    $res = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'admin001', 'password' => 'Test@123456'], $cookies);
    assertTrue($res['status'] === 200 && $res['body']['data']['role'] === 'admin' && $res['body']['data']['login_id'] === 'admin001', 'Admin login failed');
    assertTrue((bool) preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/', $res['body']['data']['last_login']), 'Admin last_login format must be Y-m-d H:i');

    $resSess = httpRequest('GET', $baseUrl . 'session.php', null, $cookies);
    assertTrue($resSess['status'] === 200 && $resSess['body']['data']['role'] === 'admin' && $resSess['body']['data']['login_id'] === 'admin001', 'GET session.php for admin failed');
    echo "[PASS] 12. Admin login & GET session.php return HTTP 200\n";

    $_SESSION = [];
    try {
        require_user_auth($pdo);
        assertTrue(false, 'Unauthenticated require_user_auth should throw');
    } catch (ApiException $e) {
        assertTrue($e->status === 403 && ($e->errors['reason'] ?? '') === 'session_required', 'Expected 403 session_required');
    }

    $_SESSION['admin'] = ['id' => 1, 'login_id' => 'admin001', 'last_login' => '2026-12-14 11:00', 'role' => 'admin'];
    try {
        require_user_auth($pdo);
        assertTrue(false, 'Admin calling require_user_auth should throw');
    } catch (ApiException $e) {
        assertTrue($e->status === 403 && ($e->errors['reason'] ?? '') === 'wrong_role', 'Expected 403 wrong_role');
    }
    $_SESSION = [];
    echo "[PASS] 13. Permission guards enforce HTTP 403 (session_required & wrong_role)\n";

    echo "\nALL 13 INTEGRATION TESTS PASSED!\n";
} finally {
    $stmt = $pdo->prepare("UPDATE users SET status = 1, last_login = :ll WHERE id = 1");
    $stmt->execute(['ll' => $origUser1LastLogin]);
}
