<?php
declare(strict_types=1);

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

$expectedMarker=trim((string)getenv('CRM_TEST_DB_MARKER')); if($expectedMarker===''){fwrite(STDERR,"Missing CRM_TEST_DB_MARKER\n");exit(1);}
require_once __DIR__ . '/../app/common/api.php';
require_once __DIR__ . '/../app/common/db.php';
require_once __DIR__ . '/../app/common/session.php';

$baseUrl = rtrim(getenv('CRM_TEST_BASE_URL') ?: 'http://127.0.0.1:8000/app/controller', '/') . '/';
$runId = bin2hex(random_bytes(3));
$probeFile = '_test_probe_' . $runId . '.php';
$probePath = __DIR__ . '/../app/controller/' . $probeFile;

if (file_exists($probePath)) {
    fwrite(STDERR, "Refusing to overwrite existing probe file: {$probePath}\n");
    exit(1);
}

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
$cliDbName = (string) $pdo->query('SELECT DATABASE()')->fetchColumn();
assertTrue($cliDbName !== '', 'CLI PDO is not connected to any database');

$createdUserIds = [];
$createdAdminIds = [];
$probeCreated = false;

try {
    $probeSrc = <<<'PROBE'
<?php
declare(strict_types=1);
require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';

api_init();
require_method(['GET']);
$action = (string) ($_GET['action'] ?? '');
$pdo = db();

if ($action === 'db_info') {
    $dbName = (string) $pdo->query('SELECT DATABASE()')->fetchColumn();
    json_response(true, 'OK', ['db_name' => $dbName, 'marker' => trim((string)getenv('CRM_TEST_DB_MARKER')), 'nonce' => isset($_GET['nonce']) ? (string)$pdo->query("SELECT password FROM admins WHERE login_id='".preg_replace('/[^a-zA-Z0-9_]/','',(string)$_GET['nonce'])."' LIMIT 1")->fetchColumn() : ''], 200);
}

if ($action === 'init_guest_session') {
    start_app_session();
    $_SESSION['guest_probe'] = '1';
    json_response(true, 'OK', ['sid' => session_id()], 200);
}

if ($action === 'require_user') {
    $auth = require_user_auth($pdo);
    json_response(true, 'OK', ['user_id' => (int) $auth['id']], 200);
}

throw new ApiException(400, 'Unknown probe action.');
PROBE;

    file_put_contents($probePath, $probeSrc, LOCK_EX);
    $probeCreated = true;

    $cookies = [];
    $res = httpRequest('GET', 'http://127.0.0.1:8000/tests/auth_session_test.php', null, $cookies);
    assertTrue($res['status'] === 403, 'Direct HTTP access to auth_session_test.php must return 403');
    echo "[PASS] 1. Direct HTTP access to test runner blocked with HTTP 403\n";

    $nt="_mk_{$runId}"; $nv="{$expectedMarker}:{$runId}"; $pdo->exec("INSERT INTO admins (login_id,password,actived_flag) VALUES ('{$nt}','{$nv}',0)"); $nid=(int)$pdo->lastInsertId(); $resDb = httpRequest('GET', $baseUrl . $probeFile . '?action=db_info&nonce='.$nt, null, $cookies); $pdo->exec("DELETE FROM admins WHERE id={$nid}"); assertTrue(($resDb['body']['data']['nonce']??'')===$nv && (($resDb['body']['data']['marker']??'')==='' || ($resDb['body']['data']['marker']??'')===$expectedMarker), 'DB marker/instance mismatch');
    assertTrue($resDb['status'] === 200, 'Probe db_info failed');
    $serverDbName = (string) ($resDb['body']['data']['db_name'] ?? '');
    assertTrue($serverDbName === $cliDbName, "Database mismatch: CLI={$cliDbName}, HTTP={$serverDbName}");
    echo "[PASS] 2. Verified CLI and HTTP server share identical physical test DB & marker ({$cliDbName})\n";

    $u1Email = "u1.{$runId}@test.local";
    $u2Email = "u2.{$runId}@test.local";
    $uPendingEmail = "upending.{$runId}@test.local";
    $uLockedEmail = "ulocked.{$runId}@test.local";
    $adminActiveId = "adm_act_{$runId}";
    $adminDisabledId = "adm_dis_{$runId}";
    $collisionId = "c_{$runId}@t.co";

    $userPassHash = password_hash('UserPass@123', PASSWORD_DEFAULT);
    $adminPassHash = password_hash('AdminPass@123', PASSWORD_DEFAULT);
    $oldTimestamp = '2026-01-01 08:00:00';

    $insUser = $pdo->prepare('INSERT INTO users (email, password, name, avatar, status, last_login) VALUES (:e, :p, :n, :a, :s, :ll)');
    foreach ([
        [$u1Email, $userPassHash, 'Test User One', '', 1, $oldTimestamp],
        [$u2Email, $userPassHash, 'Test User Two', '', 1, $oldTimestamp],
        [$uPendingEmail, $userPassHash, 'Test User Pending', '', 0, null],
        [$uLockedEmail, $userPassHash, 'Test User Locked', '', 2, null],
        [$collisionId, $userPassHash, 'Collision User', '', 1, null],
    ] as [$e, $p, $n, $a, $s, $ll]) {
        $insUser->execute(['e' => $e, 'p' => $p, 'n' => $n, 'a' => $a, 's' => $s, 'll' => $ll]);
        $createdUserIds[] = (int) $pdo->lastInsertId();
    }
    [$u1Id, $u2Id] = $createdUserIds;

    $insAdmin = $pdo->prepare('INSERT INTO admins (login_id, password, actived_flag) VALUES (:l, :p, :af)');
    foreach ([
        [$adminActiveId, $adminPassHash, 1],
        [$adminDisabledId, $adminPassHash, 0],
        [$collisionId, $adminPassHash, 1],
    ] as [$l, $p, $af]) {
        $insAdmin->execute(['l' => $l, 'p' => $p, 'af' => $af]);
        $createdAdminIds[] = (int) $pdo->lastInsertId();
    }

    $res = httpRequest('OPTIONS', $baseUrl . 'login.php', null, $cookies);
    assertTrue($res['status'] === 204, 'OPTIONS should return 204');
    assertTrue(str_contains($res['headers'], 'Access-Control-Allow-Origin: http://localhost:5173'), 'Missing CORS origin header');
    assertTrue(str_contains($res['headers'], 'Access-Control-Allow-Credentials: true'), 'Missing CORS credentials header');
    $resGet = httpRequest('GET', $baseUrl . 'login.php', null, $cookies);
    assertTrue($resGet['status'] === 405, 'GET login.php should return 405');
    echo "[PASS] 3. CORS OPTIONS preflight (204) and method guard (405)\n";

    $resSessAnon = httpRequest('GET', $baseUrl . 'session.php', null, $cookies);
    assertTrue($resSessAnon['status'] === 401, 'Unauthenticated session.php should return 401');
    $resVal = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => 'abc', 'password' => '123'], $cookies);
    assertTrue($resVal['status'] === 422 && isset($resVal['body']['errors']['identifier'], $resVal['body']['errors']['password']), 'Validation error must return 422');
    echo "[PASS] 4. Unauthenticated session (401) and input validation (422)\n";

    $resBadUser = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $u1Email, 'password' => 'WrongPass@999'], $cookies);
    assertTrue($resBadUser['status'] === 401 && $resBadUser['body']['message'] === 'Tài khoản hoặc mật khẩu không đúng.', 'Wrong user password must return 401');
    $resBadAdmin = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $adminActiveId, 'password' => 'WrongPass@999'], $cookies);
    assertTrue($resBadAdmin['status'] === 401 && $resBadAdmin['body']['message'] === 'Tài khoản hoặc mật khẩu không đúng.', 'Wrong admin password must return 401');
    $resDisAdmin = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $adminDisabledId, 'password' => 'AdminPass@123'], $cookies);
    assertTrue($resDisAdmin['status'] === 401 && $resDisAdmin['body']['message'] === 'Tài khoản hoặc mật khẩu không đúng.', 'Disabled admin must return 401');
    echo "[PASS] 5. Wrong credentials and disabled admin (actived_flag=0) return generic HTTP 401\n";

    $resPend = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $uPendingEmail, 'password' => 'UserPass@123'], $cookies);
    assertTrue($resPend['status'] === 403, 'Pending user must return 403');
    $resLock = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $uLockedEmail, 'password' => 'UserPass@123'], $cookies);
    assertTrue($resLock['status'] === 403, 'Locked user must return 403');
    echo "[PASS] 6. Pending (status=0) and locked (status=2) users return HTTP 403\n";

    $colCookies = [];
    $resCol = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $collisionId, 'password' => 'AdminPass@123'], $colCookies);
    assertTrue($resCol['status'] === 401, 'Collision identifier with wrong user password must stop at 401');
    $resColSess = httpRequest('GET', $baseUrl . 'session.php', null, $colCookies);
    assertTrue($resColSess['status'] === 401, 'No session may be established after collision user failure');
    echo "[PASS] 7. Collision check prevents admin fallback when user password fails\n";

    $u1Cookies = [];
    $resGuest = httpRequest('GET', $baseUrl . $probeFile . '?action=init_guest_session', null, $u1Cookies);
    assertTrue($resGuest['status'] === 200, 'Failed to initialize server-issued guest session');
    $preLoginSid = $u1Cookies['CRM_SID'] ?? '';
    assertTrue($preLoginSid !== '' && $preLoginSid === ($resGuest['body']['data']['sid'] ?? ''), 'Server must issue a valid pre-login CRM_SID');

    $resU1 = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $u1Email, 'password' => 'UserPass@123'], $u1Cookies);
    assertTrue($resU1['status'] === 200 && ($resU1['body']['data']['name'] ?? '') === 'Test User One', 'User 1 login failed');
    $postLoginSid = $u1Cookies['CRM_SID'] ?? '';
    assertTrue($postLoginSid !== '' && $postLoginSid !== $preLoginSid, 'Server-issued CRM_SID must rotate to a new ID upon login');

    $u1NewLastLogin = (string) $pdo->query("SELECT last_login FROM users WHERE id = {$u1Id}")->fetchColumn();
    assertTrue($u1NewLastLogin !== $oldTimestamp, 'User 1 last_login must update');
    $resU1Sess = httpRequest('GET', $baseUrl . 'session.php', null, $u1Cookies);
    assertTrue($resU1Sess['status'] === 200 && ($resU1Sess['body']['data']['role'] ?? '') === 'user', 'GET session.php for User 1 failed');
    echo "[PASS] 8. Server-issued CRM_SID rotated on User 1 login, last_login updated, session persisted\n";

    $u2Cookies = [];
    $resU2 = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $u2Email, 'password' => 'UserPass@123'], $u2Cookies);
    assertTrue($resU2['status'] === 200 && ($resU2['body']['data']['name'] ?? '') === 'Test User Two', 'User 2 login failed');
    $u2NewLastLogin = (string) $pdo->query("SELECT last_login FROM users WHERE id = {$u2Id}")->fetchColumn();
    assertTrue($u2NewLastLogin !== $oldTimestamp, 'User 2 last_login must update');
    $resGuardU2 = httpRequest('GET', $baseUrl . $probeFile . '?action=require_user', null, $u2Cookies);
    assertTrue($resGuardU2['status'] === 200 && ($resGuardU2['body']['data']['user_id'] ?? 0) === $u2Id, 'User guard must resolve user_id from session');
    echo "[PASS] 9. User 2 login updates its own last_login and guard resolves session user_id\n";

    $pdo->exec("UPDATE users SET status = 2 WHERE id = {$u1Id}");
    $resU1Revoked = httpRequest('GET', $baseUrl . 'session.php', null, $u1Cookies);
    assertTrue($resU1Revoked['status'] === 401, 'Revoked user must receive 401 on session.php');
    $resGuardRevoked = httpRequest('GET', $baseUrl . $probeFile . '?action=require_user', null, $u1Cookies);
    assertTrue($resGuardRevoked['status'] === 403 && ($resGuardRevoked['body']['errors']['reason'] ?? '') === 'session_required', 'Revoked user must receive 403 session_required on user guard');
    echo "[PASS] 10. Mid-session lock immediately invalidates session and blocks user guard (403 session_required)\n";

    $admCookies = [];
    $resAdmGuest = httpRequest('GET', $baseUrl . $probeFile . '?action=init_guest_session', null, $admCookies);
    $preAdminSid = $admCookies['CRM_SID'] ?? '';
    assertTrue($preAdminSid !== '', 'Server must issue pre-login CRM_SID for admin flow');

    $resAdm = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $adminActiveId, 'password' => 'AdminPass@123'], $admCookies);
    assertTrue($resAdm['status'] === 200 && ($resAdm['body']['data']['role'] ?? '') === 'admin', 'Admin login failed');
    $postAdminSid = $admCookies['CRM_SID'] ?? '';
    assertTrue($postAdminSid !== '' && $postAdminSid !== $preAdminSid, 'Server-issued CRM_SID must rotate on Admin login');

    $resAdmSess = httpRequest('GET', $baseUrl . 'session.php', null, $admCookies);
    assertTrue($resAdmSess['status'] === 200 && ($resAdmSess['body']['data']['login_id'] ?? '') === $adminActiveId, 'GET session.php for Admin failed');
    $resGuardAdm = httpRequest('GET', $baseUrl . $probeFile . '?action=require_user', null, $admCookies);
    assertTrue($resGuardAdm['status'] === 403 && ($resGuardAdm['body']['errors']['reason'] ?? '') === 'wrong_role', 'Admin calling user guard must return 403 wrong_role');
    echo "[PASS] 11. Server-issued CRM_SID rotated on Admin login and user guard returns 403 (wrong_role)\n";

    echo "\nALL 11 ISOLATED INTEGRATION TESTS PASSED!\n";
} finally {
    if ($probeCreated && file_exists($probePath)) {
        unlink($probePath);
    }
    if ($createdUserIds !== []) {
        $placeholders = implode(',', array_fill(0, count($createdUserIds), '?'));
        $pdo->prepare("DELETE FROM users WHERE id IN ({$placeholders})")->execute($createdUserIds);
    }
    if ($createdAdminIds !== []) {
        $placeholders = implode(',', array_fill(0, count($createdAdminIds), '?'));
        $pdo->prepare("DELETE FROM admins WHERE id IN ({$placeholders})")->execute($createdAdminIds);
    }
}
