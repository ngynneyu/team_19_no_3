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
if ($expectedMarker === '') {
    fwrite(STDERR, "Missing CRM_TEST_DB_MARKER.\n");
    exit(1);
}

$dbNameEnv = trim((string) (getenv('CRM_TEST_DB_NAME') ?: ''));
if ($dbNameEnv !== '' && strtolower($dbNameEnv) === 'final_course') {
    fwrite(STDERR, "Refusing to run DB tests against final_course.\n");
    exit(1);
}

require_once __DIR__ . '/../app/common/api.php';
require_once __DIR__ . '/../app/model/user_activate.php';
require_once __DIR__ . '/../app/controller/activate.php';
require_once __DIR__ . '/../user/activate.php';

date_default_timezone_set('Asia/Ho_Chi_Minh');

final class ActivateTestFailure extends RuntimeException {}

final class SignalBeforeLockModel extends UserActivateModel
{
    private string $barrierDir;
    private int $workerId;
    private bool $signaledWaiter = false;
    public bool $barrierSynced = false;
    public bool $waiterBlocked = false;
    public int $lockWaitMs = 0;

    public function __construct(PDO $db, string $barrierDir, int $workerId)
    {
        parent::__construct($db);
        $this->barrierDir = $barrierDir;
        $this->workerId = $workerId;
    }

    public function findPendingByTokenForUpdate(string $token): ?array
    {
        if ($this->workerId === 1 && !$this->signaledWaiter) {
            $holderLocked = $this->barrierDir . '/holder_locked';
            $waiterEntering = $this->barrierDir . '/waiter_entering_lock';
            $waiterDone = $this->barrierDir . '/waiter_done';
            $deadline = microtime(true) + 5.0;
            while (!is_file($holderLocked)) {
                if (microtime(true) >= $deadline) {
                    throw new RuntimeException('Timed out waiting for holder worker to acquire FOR UPDATE lock.');
                }
                usleep(5000);
            }
            $this->signaledWaiter = true;
            file_put_contents($waiterEntering, (string) microtime(true), LOCK_EX);
            $start = microtime(true);
            $row = parent::findPendingByTokenForUpdate($token);
            $this->lockWaitMs = (int) round((microtime(true) - $start) * 1000);
            file_put_contents($waiterDone, (string) microtime(true), LOCK_EX);
            return $row;
        }
        return parent::findPendingByTokenForUpdate($token);
    }

    public function activatePendingUser(int $id, string $token, string $nowStr): int
    {
        if ($this->workerId === 0) {
            $holderLocked = $this->barrierDir . '/holder_locked';
            $waiterEntering = $this->barrierDir . '/waiter_entering_lock';
            $waiterDone = $this->barrierDir . '/waiter_done';
            file_put_contents($holderLocked, (string) microtime(true), LOCK_EX);
            $deadline = microtime(true) + 5.0;
            while (!is_file($waiterEntering)) {
                if (microtime(true) >= $deadline) {
                    throw new RuntimeException('Timed out waiting for waiter worker to enter FOR UPDATE lock.');
                }
                usleep(5000);
            }
            // Hold lock briefly so worker 1 blocks inside InnoDB SELECT ... FOR UPDATE.
            usleep(300000);
            $this->waiterBlocked = !is_file($waiterDone);
            $this->barrierSynced = true;
        }
        return parent::activatePendingUser($id, $token, $nowStr);
    }
}

final class ClockAdvancingActivateModel extends UserActivateModel
{
    /** @var callable(int):void */
    private $advanceClock;
    private int $stepSeconds;

    public function __construct(PDO $db, callable $advanceClock, int $stepSeconds)
    {
        parent::__construct($db);
        $this->advanceClock = $advanceClock;
        $this->stepSeconds = $stepSeconds;
    }

    public function activatePendingUser(int $id, string $token, string $nowStr): int
    {
        ($this->advanceClock)($this->stepSeconds);
        $later = (new DateTimeImmutable($nowStr, new DateTimeZone('Asia/Ho_Chi_Minh')))
            ->modify('+' . $this->stepSeconds . ' seconds')
            ->format('Y-m-d H:i:s');
        return parent::activatePendingUser($id, $token, $later);
    }
}

final class ThrowingActivateModel extends UserActivateModel
{
    public function activatePendingUser(int $id, string $token, string $nowStr): int
    {
        throw new RuntimeException('Simulated UPDATE failure for rollback test');
    }
}

function connect_test_db(string $dbNameEnv): PDO
{
    if ($dbNameEnv !== '') {
        $dbHost = trim((string) (getenv('CRM_TEST_DB_HOST') ?: '127.0.0.1'));
        $dbPort = (int) (getenv('CRM_TEST_DB_PORT') ?: 3306);
        $dbUser = (string) (getenv('CRM_TEST_DB_USER') ?: 'root');
        $dbPass = (string) (getenv('CRM_TEST_DB_PASS') ?: '');
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $dbHost, $dbPort, $dbNameEnv);
        return new PDO($dsn, $dbUser, $dbPass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false,
        ]);
    }
    require_once __DIR__ . '/../app/common/db.php';
    return db();
}

function verify_marker(PDO $pdo, string $expectedMarker): string
{
    $actualDb = (string) $pdo->query('SELECT DATABASE()')->fetchColumn();
    if ($actualDb === '' || strtolower($actualDb) === 'final_course') {
        throw new RuntimeException("Refusing to write: unsafe active database '{$actualDb}'.");
    }
    try {
        $stmt = $pdo->prepare('SELECT marker FROM crm_test_marker WHERE id = 1 LIMIT 1');
        $stmt->execute();
        $actual = $stmt->fetchColumn();
    } catch (Throwable $e) {
        throw new RuntimeException("Refusing to write: missing table crm_test_marker on '{$actualDb}'.", 0, $e);
    }
    if (!is_string($actual) || trim($actual) === '' || !hash_equals($expectedMarker, trim($actual))) {
        throw new RuntimeException("Refusing to write: crm_test_marker mismatch on '{$actualDb}'.");
    }
    return $actualDb;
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

function count_user_by_email(PDO $pdo, string $email): int
{
    $stmt = $pdo->prepare('SELECT COUNT(*) FROM users WHERE email = ?');
    $stmt->execute([$email]);
    return (int) $stmt->fetchColumn();
}

function cleanup_created_users(PDO $pdo, array $createdIds): void
{
    if (!$createdIds) {
        return;
    }
    $placeholders = implode(',', array_fill(0, count($createdIds), '?'));
    $del = $pdo->prepare("DELETE FROM users WHERE id IN ({$placeholders})");
    $del->execute($createdIds);
}

function remove_dir_recursive(?string $dir): void
{
    if ($dir === null || $dir === '' || !is_dir($dir)) {
        return;
    }
    foreach (glob($dir . '/*') ?: [] as $item) {
        if (is_file($item)) {
            @unlink($item);
        }
    }
    @rmdir($dir);
}

$passed = 0;
function ok(bool $cond, string $label): void
{
    global $passed;
    if (!$cond) {
        throw new ActivateTestFailure($label);
    }
    $passed += 1;
    echo "OK  {$label}\n";
}

$opts = getopt('', ['worker', 'token:', 'now:', 'worker-id:', 'barrier-dir:', 'simulate-fail', 'seed-suffix:']);
$pdo = connect_test_db($dbNameEnv);
$dbName = verify_marker($pdo, $expectedMarker);

// Concurrent worker mode with deterministic FOR UPDATE lock-wait barrier
if (isset($opts['worker'])) {
    $now = strtotime((string) ($opts['now'] ?? 'now'));
    $workerId = (int) ($opts['worker-id'] ?? 0);
    $barrierDir = (string) ($opts['barrier-dir'] ?? '');
    if ($barrierDir === '' || !is_dir($barrierDir)) {
        fwrite(STDERR, "Invalid barrier-dir.\n");
        exit(1);
    }
    $model = new SignalBeforeLockModel($pdo, $barrierDir, $workerId);
    $controller = new UserActivateController($model, static fn(): int => $now);
    $res = $controller->evaluate(true, (string) ($opts['token'] ?? ''));
    echo json_encode([
        'status' => $res['status'],
        'success' => $res['success'],
        'barrier_synced' => $model->barrierSynced,
        'waiter_blocked' => $model->waiterBlocked,
        'lock_wait_ms' => $model->lockWaitMs,
    ]);
    exit(0);
}

$createdIds = [];
$barrierDir = null;
$exitCode = 0;

try {
    // Intentional failure mode to verify finally cleanup runs before non-zero exit
    if (isset($opts['simulate-fail'])) {
        $suffix = (string) ($opts['seed-suffix'] ?? ('simfail_' . bin2hex(random_bytes(4))));
        seed_user(
            $pdo,
            $createdIds,
            $suffix,
            0,
            bin2hex(random_bytes(32)),
            date('Y-m-d H:i:s', time() + 3600),
            date('Y-m-d H:i:s', time() - 60)
        );
        ok(false, 'Intentional failure to verify cleanup');
    }

    $runTag = bin2hex(random_bytes(4));
    $baseTs = (new DateTimeImmutable('2026-12-24 12:00:00', new DateTimeZone('Asia/Ho_Chi_Minh')))->getTimestamp();
    $nowStr = date('Y-m-d H:i:s', $baseTs);
    $createdStr = date('Y-m-d H:i:s', $baseTs - 86400);
    $controller = new UserActivateController(new UserActivateModel($pdo), static fn(): int => $baseTs);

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

    // 5. Locked user, unknown token, NULL token_expired -> all 404 generic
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

    ok($controller->evaluate(true, "'or'1'='1")['status'] === 404, 'Payload SQLi không khoảng trắng an toàn qua PDO');

    // 6. Concurrent activation across 2 separate PHP processes synchronized at UPDATE barrier
    $tokRace = bin2hex(random_bytes(32));
    $idRace = seed_user($pdo, $createdIds, "{$runTag}_race", 0, $tokRace, date('Y-m-d H:i:s', $baseTs + 3600), $createdStr);
    $barrierDir = sys_get_temp_dir() . '/crm_act_barrier_' . bin2hex(random_bytes(6));
    if (!mkdir($barrierDir, 0700, true) && !is_dir($barrierDir)) {
        throw new RuntimeException('Cannot create barrier directory.');
    }
    $procs = [];
    $pipesList = [];
    for ($i = 0; $i < 2; $i++) {
        $cmd = [
            PHP_BINARY,
            __FILE__,
            '--worker',
            "--token={$tokRace}",
            "--now={$nowStr}",
            "--worker-id={$i}",
            "--barrier-dir={$barrierDir}",
        ];
        $descriptors = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']];
        $procs[$i] = proc_open($cmd, $descriptors, $pipes);
        fclose($pipes[0]);
        $pipesList[$i] = $pipes;
    }
    $results = [];
    for ($i = 0; $i < 2; $i++) {
        $out = stream_get_contents($pipesList[$i][1]);
        $err = stream_get_contents($pipesList[$i][2]);
        fclose($pipesList[$i][1]);
        fclose($pipesList[$i][2]);
        $exit = proc_close($procs[$i]);
        ok($exit === 0, "Worker {$i} thoát sạch (exit=0)" . ($err ? " stderr={$err}" : ''));
        $results[$i] = json_decode((string) $out, true) ?: [];
    }
    ok(($results[0]['barrier_synced'] ?? false) === true, 'Worker 0 giữ lock FOR UPDATE cho tới khi worker 1 vào chờ');
    ok(($results[0]['waiter_blocked'] ?? false) === true, 'Worker 1 bị chặn thật trước khi worker 0 UPDATE và commit');
    ok((int) ($results[1]['lock_wait_ms'] ?? 0) >= 120, 'Worker 1 thực sự chờ lock InnoDB FOR UPDATE (>=120ms)');
    ok((int) ($results[0]['status'] ?? 0) === 200 && (int) ($results[1]['status'] ?? 0) === 404, '2 tiến trình đồng thời: worker 0 trả 200, worker 1 trả 404');
    $afterRace = fetch_user_state($pdo, $idRace);
    ok((int) $afterRace['status'] === 1 && $afterRace['activation_token'] === '' && $afterRace['token_expired'] === null, 'DB sau race đúng status=1, token="", expired=NULL');

    // 6b. Expiry crossed between initial check and conditional UPDATE -> re-checks with fresh clock and returns 410
    $tokClock = bin2hex(random_bytes(32));
    $idClock = seed_user($pdo, $createdIds, "{$runTag}_clock", 0, $tokClock, $nowStr, $createdStr);
    $advClockTs = $baseTs;
    $clockModel = new ClockAdvancingActivateModel(
        $pdo,
        static function (int $sec) use (&$advClockTs): void {
            $advClockTs += $sec;
        },
        2
    );
    $clockController = new UserActivateController($clockModel, static function () use (&$advClockTs): int {
        return $advClockTs;
    });
    $resClock = $clockController->evaluate(true, $tokClock);
    ok($resClock['status'] === 410 && $resClock['message'] === UserActivateController::MSG_EXPIRED, 'Quá hạn đúng lúc giữa check và UPDATE trả 410');
    ok(!$pdo->inTransaction(), 'Transaction đã rollback sạch sau ca quá hạn giữa chừng');
    $afterClock = fetch_user_state($pdo, $idClock);
    ok((int) $afterClock['status'] === 0 && $afterClock['activation_token'] === $tokClock && $afterClock['token_expired'] === $nowStr, 'Ca quá hạn giữa chừng giữ nguyên DB');

    // 6c. Exception during UPDATE rolls back cleanly without leaking open transaction
    $tokThrow = bin2hex(random_bytes(32));
    $idThrow = seed_user($pdo, $createdIds, "{$runTag}_throw", 0, $tokThrow, date('Y-m-d H:i:s', $baseTs + 3600), $createdStr);
    $throwController = new UserActivateController(new ThrowingActivateModel($pdo), static fn(): int => $baseTs);
    $threw = false;
    try {
        $throwController->evaluate(true, $tokThrow);
    } catch (RuntimeException $ex) {
        $threw = str_contains($ex->getMessage(), 'Simulated UPDATE failure');
    }
    ok($threw, 'Ngoại lệ trong UPDATE được truyền ra ngoài đúng chuẩn');
    ok(!$pdo->inTransaction(), 'Transaction đã rollback sạch khi UPDATE ném ngoại lệ');
    ok((int) fetch_user_state($pdo, $idThrow)['status'] === 0, 'DB giữ nguyên status=0 khi UPDATE ném ngoại lệ');

    // 7. Self-test cleanup when an assertion fails mid-run (unrelated sentinel row stays intact)
    $sentinelSuffix = "{$runTag}_sentinel";
    $sentinelEmail = "act_test_{$sentinelSuffix}@example.test";
    seed_user($pdo, $createdIds, $sentinelSuffix, 0, bin2hex(random_bytes(32)), date('Y-m-d H:i:s', $baseTs + 3600), $createdStr);
    $failSuffix = "{$runTag}_simfail";
    $failEmail = "act_test_{$failSuffix}@example.test";
    $failCmd = [PHP_BINARY, __FILE__, '--simulate-fail', "--seed-suffix={$failSuffix}"];
    $failProc = proc_open($failCmd, [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $failPipes);
    fclose($failPipes[0]);
    $failOut = stream_get_contents($failPipes[1]);
    $failErr = stream_get_contents($failPipes[2]);
    fclose($failPipes[1]);
    fclose($failPipes[2]);
    $failExit = proc_close($failProc);
    ok($failExit === 1, 'Ca cố ý fail thoát mã lỗi 1' . ($failOut ? " stdout={$failOut}" : ''));
    ok(str_contains((string) $failErr, 'Intentional failure to verify cleanup'), 'Ca cố ý fail báo đúng lý do assertion');
    ok(count_user_by_email($pdo, $failEmail) === 0, 'Ca cố ý fail vẫn dọn sạch dữ liệu do lần chạy tạo ra');
    ok(count_user_by_email($pdo, $sentinelEmail) === 1, 'Dữ liệu khác ngoài lần chạy fail vẫn còn nguyên');

    echo "\nALL PASSED: {$passed} assertions on DB {$dbName}\n";
} catch (Throwable $e) {
    fwrite(STDERR, 'FAIL: ' . $e->getMessage() . "\n");
    $exitCode = 1;
} finally {
    remove_dir_recursive($barrierDir);
    cleanup_created_users($pdo, $createdIds);
}

exit($exitCode);
