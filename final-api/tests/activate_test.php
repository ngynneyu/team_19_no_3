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

$expectedMarker = trim((string) (getenv('CRM_TEST_DB_MARKER') ?: ''));
$dbName = trim((string) (getenv('CRM_TEST_DB_NAME') ?: ''));
$dbHost = trim((string) (getenv('CRM_TEST_DB_HOST') ?: '127.0.0.1'));
$dbPort = (int) (getenv('CRM_TEST_DB_PORT') ?: 3306);
$dbUser = (string) (getenv('CRM_TEST_DB_USER') ?: 'root');
$dbPass = (string) (getenv('CRM_TEST_DB_PASS') ?: '');

if ($expectedMarker === '' || $dbName === '' || strtolower($dbName) === 'final_course') {
    fwrite(STDERR, "Require CRM_TEST_DB_MARKER and isolated CRM_TEST_DB_NAME (not final_course).\n");
    exit(1);
}

require_once __DIR__ . '/../app/common/api.php';
require_once __DIR__ . '/../app/model/user_activate.php';
require_once __DIR__ . '/../app/controller/activate.php';
require_once __DIR__ . '/../user/activate.php';

date_default_timezone_set('Asia/Ho_Chi_Minh');

function connect_test_db(string $host, int $port, string $name, string $user, string $pass): PDO
{
    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $name);
    return new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_STRINGIFY_FETCHES => false,
    ]);
}

function verify_marker(PDO $pdo, string $expectedMarker): void
{
    $actualDb = (string) $pdo->query('SELECT DATABASE()')->fetchColumn();
    if ($actualDb === '' || strtolower($actualDb) === 'final_course') {
        fwrite(STDERR, "Refusing to write: unsafe active database '{$actualDb}'.\n");
        exit(1);
    }
    try {
        $stmt = $pdo->prepare('SELECT marker FROM crm_test_marker WHERE id = 1 LIMIT 1');
        $stmt->execute();
        $actual = $stmt->fetchColumn();
    } catch (Throwable $e) {
        fwrite(STDERR, "Refusing to write: missing table crm_test_marker on '{$actualDb}'.\n");
        exit(1);
    }
    if (!is_string($actual) || trim($actual) === '' || !hash_equals($expectedMarker, trim($actual))) {
        fwrite(STDERR, "Refusing to write: crm_test_marker mismatch on '{$actualDb}'.\n");
        exit(1);
    }
}

$pdo = connect_test_db($dbHost, $dbPort, $dbName, $dbUser, $dbPass);
verify_marker($pdo, $expectedMarker);

// Concurrent worker mode for deterministic race check
$workerOpts = getopt('', ['worker', 'token:', 'now:']);
if (isset($workerOpts['worker'])) {
    $now = strtotime((string) ($workerOpts['now'] ?? 'now'));
    $controller = new UserActivateController(new UserActivateModel($pdo), static fn(): int => $now);
    $res = $controller->evaluate(true, (string) ($workerOpts['token'] ?? ''));
    echo json_encode(['status' => $res['status'], 'success' => $res['success']]);
    exit(0);
}

$passed = 0;
function ok(bool $cond, string $label): void
{
    global $passed;
    if (!$cond) {
        fwrite(STDERR, "FAIL: {$label}\n");
        exit(1);
    }
    $passed += 1;
    echo "OK  {$label}\n";
}

function seed_user(PDO $pdo, array &$createdIds, string $suffix, int $status, string $token, ?string $expired, string $created): int
{
    $email = "act_test_{$suffix}@example.test";
    $stmt = $pdo->prepare(
        'INSERT INTO users (email, password, name, avatar, status, activation_token, token_expired, created)
         VALUES (:email, :password, :name, :avatar, :status, :token, :expired, :created)'
    );
    $stmt->execute([
        'email' => $email,
        'password' => password_hash('Test@123456', PASSWORD_DEFAULT),
        'name' => 'Test Activate',
        'avatar' => '',
        'status' => $status,
        'token' => $token,
        'expired' => $expired,
        'created' => $created,
    ]);
    $id = (int) $pdo->lastInsertId();
    $createdIds[] = $id;
    return $id;
}

function fetch_user_state(PDO $pdo, int $id): ?array
{
    $stmt = $pdo->prepare('SELECT id, status, activation_token, token_expired FROM users WHERE id = ?');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    return is_array($row) ? $row : null;
}

$createdIds = [];
$runTag = bin2hex(random_bytes(4));
$baseTs = (new DateTimeImmutable('2026-12-24 12:00:00', new DateTimeZone('Asia/Ho_Chi_Minh')))->getTimestamp();
$nowStr = date('Y-m-d H:i:s', $baseTs);
$createdStr = date('Y-m-d H:i:s', $baseTs - 86400);
$controller = new UserActivateController(new UserActivateModel($pdo), static fn(): int => $baseTs);

try {
    ok(true, 'Xác minh crm_test_marker trên DB thử cô lập trước khi ghi');

    // 1. Redirect bridge unit checks (no DB consumption)
    $sampleTok = bin2hex(random_bytes(32));
    ok(
        build_frontend_activate_redirect_url(['token' => $sampleTok], 'http://localhost:5173/')
            === 'http://localhost:5173/#activate?token=' . $sampleTok,
        'Redirect bridge giữ đúng token và hash #activate'
    );
    ok(
        build_frontend_activate_redirect_url([], 'http://localhost:5173') === 'http://localhost:5173/#activate',
        'Redirect bridge thiếu token chuyển về #activate'
    );
    ok(
        build_frontend_activate_redirect_url(['token' => ['bad']], 'http://localhost:5173') === 'http://localhost:5173/#activate?token=',
        'Redirect bridge token sai kiểu không làm crash'
    );
    ok(
        build_frontend_activate_redirect_url(['token' => str_repeat('a', 300)], 'http://localhost:5173') === 'http://localhost:5173/#activate?token=',
        'Redirect bridge chặn token quá dài'
    );
    ok(
        build_frontend_activate_redirect_url(['token' => 'abc'], 'javascript:alert(1)') === 'http://localhost:5173/#activate?token=abc',
        'Redirect bridge chặn APP_FRONTEND_URL không hợp lệ'
    );

    // 2. Invalid syntax (422)
    foreach ([
        ['missing', false, null],
        ['empty', true, ''],
        ['whitespace', true, '   '],
        ['array', true, ['x']],
        ['int', true, 123],
        ['too_long', true, str_repeat('a', 65)],
        ['has_space', true, 'abc def'],
        ['sqli_space', true, "' OR '1'='1"],
    ] as [$label, $has, $val]) {
        $res = $controller->evaluate($has, $val);
        ok($res['status'] === 422 && $res['success'] === false && isset($res['errors']['token']), "Từ chối 422 ({$label})");
        ok($res['message'] === UserActivateController::MSG_INVALID, "Đúng thông báo lỗi chung ({$label})");
    }

    // 3. Exact boundary valid (token_expired == now)
    $tokExact = strtolower(bin2hex(random_bytes(32)));
    $idExact = seed_user($pdo, $createdIds, "{$runTag}_exact", 0, $tokExact, $nowStr, $createdStr);
    // Case-sensitive mismatch must fail with 404 without mutating row
    $upperTok = strtoupper($tokExact);
    if ($upperTok !== $tokExact) {
        $resUpper = $controller->evaluate(true, $upperTok);
        ok($resUpper['status'] === 404, 'Từ chối token sai hoa/thường (404)');
        $stillPending = fetch_user_state($pdo, $idExact);
        ok((int) $stillPending['status'] === 0 && $stillPending['activation_token'] === $tokExact, 'Token sai hoa/thường giữ nguyên DB');
    }
    $resOk = $controller->evaluate(true, $tokExact);
    ok($resOk['status'] === 200 && $resOk['success'] === true, 'Đúng mốc hạn token_expired == now kích hoạt 200');
    ok($resOk['message'] === UserActivateController::MSG_SUCCESS, 'Đúng thông báo thành công');
    ok(!str_contains(json_encode($resOk), '@example.test') && !str_contains(json_encode($resOk), $tokExact), 'Phản hồi 200 không lộ email hoặc token');
    $afterOk = fetch_user_state($pdo, $idExact);
    ok((int) $afterOk['status'] === 1 && $afterOk['activation_token'] === '' && $afterOk['token_expired'] === null, 'DB cập nhật status=1, token="", expired=NULL');

    // Replay same token (F5 / mở lại)
    $resReplay = $controller->evaluate(true, $tokExact);
    ok($resReplay['status'] === 404 && $resReplay['message'] === UserActivateController::MSG_INVALID, 'Mở lại/F5 sau kích hoạt trả 404 chung');

    // 4. Expired (token_expired = now - 1s)
    $tokExp = bin2hex(random_bytes(32));
    $expStr = date('Y-m-d H:i:s', $baseTs - 1);
    $idExp = seed_user($pdo, $createdIds, "{$runTag}_exp", 0, $tokExp, $expStr, $createdStr);
    $resExp = $controller->evaluate(true, $tokExp);
    ok($resExp['status'] === 410 && $resExp['message'] === UserActivateController::MSG_EXPIRED, 'Quá hạn 1 giây trả 410 và đúng thông báo');
    $afterExp = fetch_user_state($pdo, $idExp);
    ok((int) $afterExp['status'] === 0 && $afterExp['activation_token'] === $tokExp && $afterExp['token_expired'] === $expStr, 'Ca hết hạn giữ nguyên DB');

    // 5. Locked user, unknown token, deleted user, NULL token_expired -> all 404 generic
    $tokLocked = bin2hex(random_bytes(32));
    $idLocked = seed_user($pdo, $createdIds, "{$runTag}_locked", 2, $tokLocked, date('Y-m-d H:i:s', $baseTs + 3600), $createdStr);
    $resLocked = $controller->evaluate(true, $tokLocked);
    ok($resLocked['status'] === 404 && $resLocked['message'] === UserActivateController::MSG_INVALID, 'User bị khóa trả 404 chung');
    ok((int) fetch_user_state($pdo, $idLocked)['status'] === 2, 'User bị khóa giữ nguyên status=2');

    $tokNullExp = bin2hex(random_bytes(32));
    seed_user($pdo, $createdIds, "{$runTag}_nullexp", 0, $tokNullExp, null, $createdStr);
    ok($controller->evaluate(true, $tokNullExp)['status'] === 404, 'Pending user thiếu token_expired trả 404 chung');

    $resUnknown = $controller->evaluate(true, bin2hex(random_bytes(32)));
    ok($resUnknown['status'] === 404 && $resUnknown['message'] === UserActivateController::MSG_INVALID, 'Token lạ / đã xóa trả 404 chung');

    // SQLi without spaces through PDO
    ok($controller->evaluate(true, "'or'1'='1")['status'] === 404, 'Payload SQLi không khoảng trắng an toàn qua PDO');

    // 6. Concurrent activation across 2 separate PHP processes
    $tokRace = bin2hex(random_bytes(32));
    $idRace = seed_user($pdo, $createdIds, "{$runTag}_race", 0, $tokRace, date('Y-m-d H:i:s', $baseTs + 3600), $createdStr);
    $cmd = [PHP_BINARY, __FILE__, '--worker', "--token={$tokRace}", "--now={$nowStr}"];
    $procs = [];
    $pipesList = [];
    for ($i = 0; $i < 2; $i++) {
        $descriptors = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']];
        $procs[$i] = proc_open($cmd, $descriptors, $pipes);
        fclose($pipes[0]);
        $pipesList[$i] = $pipes;
    }
    $statuses = [];
    for ($i = 0; $i < 2; $i++) {
        $out = stream_get_contents($pipesList[$i][1]);
        $err = stream_get_contents($pipesList[$i][2]);
        fclose($pipesList[$i][1]);
        fclose($pipesList[$i][2]);
        $exit = proc_close($procs[$i]);
        ok($exit === 0, "Worker {$i} thoát sạch (exit=0)" . ($err ? " stderr={$err}" : ''));
        $decoded = json_decode((string) $out, true);
        $statuses[] = (int) ($decoded['status'] ?? 0);
    }
    sort($statuses);
    ok($statuses === [200, 404], '2 tiến trình đồng thời: đúng 1 lần 200, 1 lần 404');
    $afterRace = fetch_user_state($pdo, $idRace);
    ok((int) $afterRace['status'] === 1 && $afterRace['activation_token'] === '' && $afterRace['token_expired'] === null, 'DB sau race đúng status=1, token="", expired=NULL');

    echo "\nALL PASSED: {$passed} assertions on DB {$dbName}\n";
} finally {
    if ($createdIds) {
        $placeholders = implode(',', array_fill(0, count($createdIds), '?'));
        $del = $pdo->prepare("DELETE FROM users WHERE id IN ({$placeholders})");
        $del->execute($createdIds);
    }
}
