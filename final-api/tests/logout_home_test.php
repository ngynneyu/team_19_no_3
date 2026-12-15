<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['success' => false, 'code' => 403, 'message' => 'CLI only.', 'data' => null, 'errors' => new stdClass()], JSON_UNESCAPED_UNICODE);
    exit;
}

if (getenv('CRM_RUN_DB_TESTS') !== '1') {
    fwrite(STDERR, "Refusing to run DB-mutating test suite without CRM_RUN_DB_TESTS=1.\n");
    exit(1);
}

$expectedMarker = trim((string) getenv('CRM_TEST_DB_MARKER'));
if ($expectedMarker === '') {
    fwrite(STDERR, "Refusing to run: CRM_TEST_DB_MARKER is missing.\n");
    exit(1);
}

require_once __DIR__ . '/../app/common/api.php';
require_once __DIR__ . '/../app/common/db.php';

function failTest(string $msg): void {
    throw new RuntimeException("ASSERTION FAILED: {$msg}");
}

function checkTrue(bool $cond, string $msg): void {
    if (!$cond) failTest($msg);
}

function req(string $method, string $url, ?array $json = null, array &$cookies = []): array {
    $origin = 'http://localhost:5173';
    $headers = [
        'Accept: application/json',
        'Origin: ' . $origin,
        'X-Test-Db-Marker: ' . trim((string) getenv('CRM_TEST_DB_MARKER')),
    ];
    if (!empty($cookies)) {
        $pairs = [];
        foreach ($cookies as $k => $v) $pairs[] = "{$k}={$v}";
        $headers[] = 'Cookie: ' . implode('; ', $pairs);
    }
    $body = null;
    if ($json !== null) {
        $headers[] = 'Content-Type: application/json';
        $body = json_encode($json, JSON_UNESCAPED_UNICODE);
    }
    $ctx = stream_context_create([
        'http' => [
            'method' => $method,
            'header' => implode("\r\n", $headers),
            'content' => $body ?? '',
            'ignore_errors' => true,
            'timeout' => 10,
        ],
    ]);
    $raw = @file_get_contents($url, false, $ctx);
    if ($raw === false) failTest("HTTP request failed: {$method} {$url}");
    $respHeaders = $http_response_header ?? [];
    $status = 0;
    foreach ($respHeaders as $h) {
        if (preg_match('#^HTTP/\S+\s+(\d{3})#', $h, $m)) $status = (int) $m[1];
        if (stripos($h, 'Set-Cookie:') === 0) {
            $cookiePart = trim(substr($h, strlen('Set-Cookie:')));
            $nv = explode(';', $cookiePart, 2)[0];
            $eq = strpos($nv, '=');
            if ($eq !== false) {
                $ck = trim(substr($nv, 0, $eq));
                $cv = trim(substr($nv, $eq + 1));
                if ($cv === '' || stripos($cookiePart, 'expires=Thu, 01-Jan-1970') !== false) {
                    unset($cookies[$ck]);
                } else {
                    $cookies[$ck] = $cv;
                }
            }
        }
    }
    $decoded = ($raw === '') ? null : json_decode($raw, true);
    return ['status' => $status, 'body' => $decoded];
}

$pdo = db();
$cliMarker = trim((string) $pdo->query('SELECT marker FROM test_db_marker WHERE id = 1 LIMIT 1')->fetchColumn());
checkTrue($cliMarker !== '' && hash_equals($expectedMarker, $cliMarker), 'CLI test_db_marker mismatch');

$baseUrl = rtrim((string) (getenv('CRM_TEST_BASE_URL') ?: 'http://127.0.0.1:8000'), '/');
$probeTag = bin2hex(random_bytes(4));
$probeFile = "_test_logout_probe_{$probeTag}.php";
$probePath = __DIR__ . '/../app/controller/' . $probeFile;
$probeUrl = $baseUrl . '/app/controller/' . $probeFile . '?action=db_info';
$probeCreated = false;

if (file_exists($probePath)) {
    fwrite(STDERR, "Refusing to overwrite existing probe file: {$probePath}\n");
    exit(1);
}

$loginUrl = $baseUrl . '/app/controller/login.php';
$sessionUrl = $baseUrl . '/app/controller/session.php';
$logoutUrl = $baseUrl . '/app/controller/logout.php';
$customersUrl = $baseUrl . '/app/controller/customers.php';
$ordersUrl = $baseUrl . '/app/controller/orders.php';

$dbName = trim((string) $pdo->query('SELECT DATABASE()')->fetchColumn());
$cHealth = [];

$tag = bin2hex(random_bytes(4));
$u1Email = "logout_u1_{$tag}@example.com";
$u2Email = "logout_u2_{$tag}@example.com";
$aLogin = "logout_adm_{$tag}";
$pass = 'TestPass123';
$hash = password_hash($pass, PASSWORD_BCRYPT);

try {
    $probeSrc = <<<'PROBE'
<?php
declare(strict_types=1);
require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';
api_init();
require_method(['GET']);
if (($_GET['action'] ?? '') !== 'db_info') {
    throw new ApiException(400, 'Unknown probe action.');
}
$hdr = trim((string) ($_SERVER['HTTP_X_TEST_DB_MARKER'] ?? ''));
$dbm = '';
try {
    $dbm = trim((string) db()->query('SELECT marker FROM test_db_marker WHERE id = 1 LIMIT 1')->fetchColumn());
} catch (Throwable $e) {
    $dbm = '';
}
json_response(true, 'OK', ['matched' => ($hdr !== '' && $dbm !== '' && hash_equals($hdr, $dbm))], 200);
PROBE;

    $written = file_put_contents($probePath, $probeSrc, LOCK_EX);
    checkTrue($written !== false && is_file($probePath), 'Failed to write temporary HTTP probe file');
    $probeCreated = true;

    // 1. Strictly read-only verification of CLI & HTTP test_db_marker before any DB writes
    $rHealth = req('GET', $probeUrl, null, $cHealth);
    checkTrue(
        $dbName !== '' && $cliMarker !== '' && $rHealth['status'] === 200 && (($rHealth['body']['data']['matched'] ?? false) === true),
        'HTTP test_db_marker mismatch or unverified before DB writes'
    );
    echo "[PASS] 1. Verified read-only test_db_marker (CLI) and HTTP API readiness before DB writes\n";

    $cOpt = [];
    checkTrue(req('OPTIONS', $logoutUrl, null, $cOpt)['status'] === 204, 'OPTIONS logout failed');
    checkTrue(req('GET', $logoutUrl, null, $cOpt)['status'] === 405, 'GET logout should return 405');
    checkTrue(req('POST', $logoutUrl, null, $cOpt)['status'] === 401, 'Unauthenticated POST logout should return 401');
    echo "[PASS] 2. Logout CORS (204), method guard (405), and unauthenticated guard (401)\n";
    $stmtU = $pdo->prepare('INSERT INTO users (email, password, name, avatar, status, created) VALUES (:e, :p, :n, :a, 1, NOW())');
    $stmtU->execute(['e' => $u1Email, 'p' => $hash, 'n' => 'User One Home', 'a' => 'u1.png']);
    $u1Id = (int) $pdo->lastInsertId();
    $stmtU->execute(['e' => $u2Email, 'p' => $hash, 'n' => 'User Two Home', 'a' => '']);
    $u2Id = (int) $pdo->lastInsertId();
    $stmtA = $pdo->prepare('INSERT INTO admins (login_id, password, actived_flag, created) VALUES (:l, :p, 1, NOW())');
    $stmtA->execute(['l' => $aLogin, 'p' => $hash]);
    $aId = (int) $pdo->lastInsertId();

    // User 1 login -> session -> logout -> stale cookie blocked
    $cU1 = [];
    $rLogin1 = req('POST', $loginUrl, ['identifier' => $u1Email, 'password' => $pass], $cU1);
    // Confirms HTTP server is connected to the exact same isolated test DB as CLI
    checkTrue($rLogin1['status'] === 200 && ($rLogin1['body']['data']['role'] ?? '') === 'user', 'User 1 login failed');
    checkTrue(($rLogin1['body']['data']['avatar_url'] ?? '') === '/web/avatar/u1.png', 'User 1 avatar_url mismatch');
    $staleSid = $cU1['CRM_SID'] ?? '';
    checkTrue($staleSid !== '', 'Missing CRM_SID for User 1');

    $rSess1 = req('GET', $sessionUrl, null, $cU1);
    checkTrue($rSess1['status'] === 200 && ($rSess1['body']['data']['name'] ?? '') === 'User One Home', 'GET session User 1 failed');

    $rOut1 = req('POST', $logoutUrl, null, $cU1);
    checkTrue($rOut1['status'] === 200 && $rOut1['body']['data'] === null, 'POST logout User 1 failed');
    echo "[PASS] 3. User 1 login, GET session (with avatar_url), and POST logout (200, data=null)\n";

    $cReplaySess = ['CRM_SID' => $staleSid];
    checkTrue(req('GET', $sessionUrl, null, $cReplaySess)['status'] === 401, 'Stale cookie should return 401 on session.php');
    $cReplayCust = ['CRM_SID' => $staleSid];
    $rCustStale = req('GET', $customersUrl, null, $cReplayCust);
    checkTrue($rCustStale['status'] === 403 && ($rCustStale['body']['errors']['reason'] ?? '') === 'session_required', 'Stale cookie should return 403 session_required on customers.php');
    $cReplayOrd = ['CRM_SID' => $staleSid];
    $rOrdStale = req('GET', $ordersUrl, null, $cReplayOrd);
    checkTrue($rOrdStale['status'] === 403 && ($rOrdStale['body']['errors']['reason'] ?? '') === 'session_required', 'Stale cookie should return 403 session_required on orders.php');
    echo "[PASS] 4. Replay of logged-out CRM_SID blocked on session.php (401), customers.php & orders.php (403 session_required)\n";

    // User 2 login after User 1 logout
    $cU2 = [];
    $rLogin2 = req('POST', $loginUrl, ['identifier' => $u2Email, 'password' => $pass], $cU2);
    checkTrue($rLogin2['status'] === 200 && array_key_exists('avatar_url', $rLogin2['body']['data']) && $rLogin2['body']['data']['avatar_url'] === null, 'User 2 null avatar_url mismatch');
    checkTrue(($cU2['CRM_SID'] ?? '') !== $staleSid, 'User 2 should receive fresh CRM_SID');
    checkTrue(req('POST', $logoutUrl, null, $cU2)['status'] === 200, 'User 2 logout failed');
    echo "[PASS] 5. User 2 login after User 1 logout gets isolated session (avatar_url=null) and logs out cleanly\n";

    // Admin login -> session -> logout -> stale cookie blocked
    $cAdm = [];
    $rLoginA = req('POST', $loginUrl, ['identifier' => $aLogin, 'password' => $pass], $cAdm);
    checkTrue($rLoginA['status'] === 200 && ($rLoginA['body']['data']['role'] ?? '') === 'admin', 'Admin login failed');
    $admSid = $cAdm['CRM_SID'] ?? '';
    $rSessA = req('GET', $sessionUrl, null, $cAdm);
    checkTrue($rSessA['status'] === 200 && ($rSessA['body']['data']['login_id'] ?? '') === $aLogin, 'GET session Admin failed');
    checkTrue(req('POST', $logoutUrl, null, $cAdm)['status'] === 200, 'POST logout Admin failed');
    $staleAdm = ['CRM_SID' => $admSid];
    checkTrue(req('GET', $sessionUrl, null, $staleAdm)['status'] === 401, 'Stale Admin cookie should return 401');
    echo "[PASS] 6. Admin login, GET session, POST logout, and stale Admin cookie rejection (401)\n";

    echo "\nALL 6 HOME & LOGOUT INTEGRATION TESTS PASSED!\n";
} finally {
    if ($probeCreated && file_exists($probePath)) {
        unlink($probePath);
    }
    if (isset($u1Id)) $pdo->prepare('DELETE FROM users WHERE id = :id')->execute(['id' => $u1Id]);
    if (isset($u2Id)) $pdo->prepare('DELETE FROM users WHERE id = :id')->execute(['id' => $u2Id]);
    if (isset($aId)) $pdo->prepare('DELETE FROM admins WHERE id = :id')->execute(['id' => $aId]);
}
