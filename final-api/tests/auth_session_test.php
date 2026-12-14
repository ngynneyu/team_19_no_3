
if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit;
}

if (getenv('CRM_RUN_DB_TESTS') !== '1') {
    exit(1);
}

$expectedMarker = trim((string) getenv('CRM_TEST_DB_MARKER'));
if ($expectedMarker === '') {
    fwrite(STDERR, "Refusing to run without CRM_TEST_DB_MARKER set for the isolated test DB.\n");
}

require_once __DIR__ . '/../app/common/api.php';
require_once __DIR__ . '/../app/common/db.php';
require_once __DIR__ . '/../app/common/session.php';

$baseUrl = rtrim(getenv('CRM_TEST_BASE_URL') ?: 'http://127.0.0.1:8000/app/controller', '/') . '/';
$probeFile = '_test_probe_' . $runId . '.php';
$probePath = __DIR__ . '/../app/controller/' . $probeFile;

if (file_exists($probePath)) {
    fwrite(STDERR, "Refusing to overwrite existing probe file: {$probePath}\n");
    exit(1);
}

function httpRequest(string $method, string $url, ?array $json = null, array &$cookieJar = [], string $origin = 'http://localhost:5173'): array
    $headers = [
        'Accept: application/json',
        'Origin: ' . $origin,
    ];
    if ($cookieJar !== []) {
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
            'ignore_errors' => true,
            'protocol_version' => 1.1,
        ],
    ]);

    $bodyText = file_get_contents($url, false, $ctx);
    if ($bodyText === false) {
        throw new RuntimeException('HTTP request failed: ' . $method . ' ' . $url);

    $respHeaders = function_exists('http_get_last_response_headers')
        ? (http_get_last_response_headers() ?? [])
        : [];
    $rawHeaders = implode("\r\n", $respHeaders);
    $status = 0;
    if (isset($respHeaders[0]) && preg_match('/\s(\d{3})\s/', $respHeaders[0], $m)) {
        $status = (int) $m[1];
    }

    foreach ($respHeaders as $line) {
            $cookiePart = trim(explode(';', substr($line, 11))[0]);
                [$ck, $cv] = explode('=', $cookiePart, 2);
                if ($cv === '' || str_contains($line, 'Expires=Thu, 01 Jan 1970')) {
                } else {
                    $cookieJar[$ck] = $cv;
                }
            }
        }
    }

    $body = $bodyText !== '' ? json_decode($bodyText, true) : null;
    return ['status' => $status, 'headers' => $rawHeaders, 'body' => $body, 'raw' => $bodyText];

function assertTrue(bool $cond, string $msg): void
{
    if (!$cond) {
        throw new RuntimeException('ASSERTION FAILED: ' . $msg);
}
$pdo = db();
assertTrue($cliDbName !== '', 'CLI PDO is not connected to any database');
$createdUserIds = [];
$createdAdminIds = [];

try {
    $probeSrc = <<<'PROBE'
<?php
declare(strict_types=1);
require_once __DIR__ . '/../common/session.php';

require_method(['GET']);
$action = (string) ($_GET['action'] ?? '');

if ($action === 'db_info') {
    $dbName = (string) $pdo->query('SELECT DATABASE()')->fetchColumn();
    $row = null;
    if ($nonce !== '') {
        $st = $pdo->prepare('SELECT content FROM announcements WHERE title = :t LIMIT 1');
    }
    json_response(true, 'OK', ['db_name' => $dbName, 'marker' => $envMarker, 'nonce_val' => $row], 200);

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

    $markerTitle = "_db_marker_{$runId}";
    $markerToken = "{$expectedMarker}:{$runId}";
    $pdo->prepare('INSERT INTO announcements (title, content) VALUES (:t, :c)')->execute(['t' => $markerTitle, 'c' => $markerToken]);
    try {
        $resDb = httpRequest('GET', $baseUrl . $probeFile . '?action=db_info&nonce=' . urlencode($markerTitle), null, $cookies);
        $serverDbName = (string) ($resDb['body']['data']['db_name'] ?? '');
        $serverMarker = (string) ($resDb['body']['data']['marker'] ?? '');
        $serverNonceVal = (string) ($resDb['body']['data']['nonce_val'] ?? '');
        assertTrue($serverMarker === $expectedMarker, "Test DB marker mismatch: CLI={$expectedMarker}, HTTP={$serverMarker}");
        $pdo->prepare('DELETE FROM announcements WHERE id = :id')->execute(['id' => $markerId]);
    echo "[PASS] 2. Verified CLI and HTTP server share identical physical test DB & marker ({$cliDbName})\n";
    $u1Email = "u1.{$runId}@test.local";
    $u2Email = "u2.{$runId}@test.local";
    $uPendingEmail = "upending.{$runId}@test.local";
    $adminActiveId = "adm_act_{$runId}";
    $adminDisabledId = "adm_dis_{$runId}";
    $collisionId = "c_{$runId}@t.co";

    $userPassHash = password_hash('UserPass@123', PASSWORD_DEFAULT);
    $adminPassHash = password_hash('AdminPass@123', PASSWORD_DEFAULT);
    $oldTimestamp = '2026-01-01 08:00:00';

    $insUser = $pdo->prepare('INSERT INTO users (email, password, name, avatar, status, last_login) VALUES (:e, :p, :n, :a, :s, :ll)');
        [$u1Email, $userPassHash, 'Test User One', '', 1, $oldTimestamp],
        [$u2Email, $userPassHash, 'Test User Two', '', 1, $oldTimestamp],
        [$uLockedEmail, $userPassHash, 'Test User Locked', '', 2, null],
    ] as [$e, $p, $n, $a, $s, $ll]) {
        $insUser->execute(['e' => $e, 'p' => $p, 'n' => $n, 'a' => $a, 's' => $s, 'll' => $ll]);
    }
    [$u1Id, $u2Id] = $createdUserIds;

    $insAdmin = $pdo->prepare('INSERT INTO admins (login_id, password, actived_flag) VALUES (:l, :p, :af)');
        [$adminActiveId, $adminPassHash, 1],
        [$adminDisabledId, $adminPassHash, 0],
        [$collisionId, $adminPassHash, 1],
    ] as [$l, $p, $af]) {
        $insAdmin->execute(['l' => $l, 'p' => $p, 'af' => $af]);
        $createdAdminIds[] = (int) $pdo->lastInsertId();
    }
    $res = httpRequest('OPTIONS', $baseUrl . 'login.php', null, $cookies);
    assertTrue($res['status'] === 204, 'OPTIONS should return 204');
    assertTrue(str_contains($res['headers'], 'Access-Control-Allow-Credentials: true'), 'Missing CORS credentials header');
    assertTrue($resGet['status'] === 405, 'GET login.php should return 405');
    echo "[PASS] 3. CORS OPTIONS preflight (204) and method guard (405)\n";
    $resSessAnon = httpRequest('GET', $baseUrl . 'session.php', null, $cookies);
    assertTrue($resVal['status'] === 422 && isset($resVal['body']['errors']['identifier'], $resVal['body']['errors']['password']), 'Validation error must return 422');
    $resDisAdmin = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $adminDisabledId, 'password' => 'AdminPass@123'], $cookies);
    $resPend = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $uPendingEmail, 'password' => 'UserPass@123'], $cookies);
    $resLock = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $uLockedEmail, 'password' => 'UserPass@123'], $cookies);
    echo "[PASS] 6. Pending (status=0) and locked (status=2) users return HTTP 403\n";
    $colCookies = [];
    $resCol = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $collisionId, 'password' => 'AdminPass@123'], $colCookies);

    $u1Cookies = [];
    $resGuest = httpRequest('GET', $baseUrl . $probeFile . '?action=init_guest_session', null, $u1Cookies);
    assertTrue($resGuest['status'] === 200, 'Failed to initialize server-issued guest session');
    assertTrue($preLoginSid !== '' && $preLoginSid === ($resGuest['body']['data']['sid'] ?? ''), 'Server must issue a valid pre-login CRM_SID');
    $resU1 = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $u1Email, 'password' => 'UserPass@123'], $u1Cookies);
    assertTrue($postLoginSid !== '' && $postLoginSid !== $preLoginSid, 'Server-issued CRM_SID must rotate to a new ID upon login');

    $u1NewLastLogin = (string) $pdo->query("SELECT last_login FROM users WHERE id = {$u1Id}")->fetchColumn();
    $resU1Sess = httpRequest('GET', $baseUrl . 'session.php', null, $u1Cookies);
    assertTrue($resU1Sess['status'] === 200 && ($resU1Sess['body']['data']['role'] ?? '') === 'user', 'GET session.php for User 1 failed');
    $resU2 = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $u2Email, 'password' => 'UserPass@123'], $u2Cookies);
    $resGuardU2 = httpRequest('GET', $baseUrl . $probeFile . '?action=require_user', null, $u2Cookies);
    $pdo->exec("UPDATE users SET status = 2 WHERE id = {$u1Id}");
    assertTrue($resU1Revoked['status'] === 401, 'Revoked user must receive 401 on session.php');
    $admCookies = [];
    $resAdmGuest = httpRequest('GET', $baseUrl . $probeFile . '?action=init_guest_session', null, $admCookies);
    assertTrue($preAdminSid !== '', 'Server must issue pre-login CRM_SID for admin flow');
    $resAdm = httpRequest('POST', $baseUrl . 'login.php', ['identifier' => $adminActiveId, 'password' => 'AdminPass@123'], $admCookies);
    assertTrue($postAdminSid !== '' && $postAdminSid !== $preAdminSid, 'Server-issued CRM_SID must rotate on Admin login');
    $resAdmSess = httpRequest('GET', $baseUrl . 'session.php', null, $admCookies);
    $resGuardAdm = httpRequest('GET', $baseUrl . $probeFile . '?action=require_user', null, $admCookies);
    echo "[PASS] 11. Server-issued CRM_SID rotated on Admin login and user guard returns 403 (wrong_role)\n";
    echo "\nALL 11 ISOLATED INTEGRATION TESTS PASSED!\n";
} finally {
    if ($probeCreated && file_exists($probePath)) {
        unlink($probePath);
    }
    if ($createdUserIds !== []) {
        $placeholders = implode(',', array_fill(0, count($createdUserIds), '?'));
        $pdo->prepare("DELETE FROM users WHERE id IN ({$placeholders})")->execute($createdUserIds);
    if ($createdAdminIds !== []) {
        $pdo->prepare("DELETE FROM admins WHERE id IN ({$placeholders})")->execute($createdAdminIds);
}
