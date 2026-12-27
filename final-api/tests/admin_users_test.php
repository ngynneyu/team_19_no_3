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
require_once __DIR__ . '/../app/common/db.php';
require_once __DIR__ . '/../app/common/session.php';
require_once __DIR__ . '/../app/common/upload.php';
require_once __DIR__ . '/../app/common/mail.php';
require_once __DIR__ . '/../app/model/admin_user.php';
require_once __DIR__ . '/../app/controller/users.php';

date_default_timezone_set('Asia/Ho_Chi_Minh');

function admin_users_test_pdo(): PDO
{
    $overrideName = trim((string) (getenv('CRM_TEST_DB_NAME') ?: ''));
    if ($overrideName === '') {
        return db();
    }
    $host = trim((string) (getenv('CRM_TEST_DB_HOST') ?: '127.0.0.1'));
    $port = (int) (getenv('CRM_TEST_DB_PORT') ?: 3306);
    $user = trim((string) (getenv('CRM_TEST_DB_USER') ?: 'root'));
    $pass = (string) (getenv('CRM_TEST_DB_PASS') ?: '');
    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $overrideName);
    return new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_STRINGIFY_FETCHES => false,
    ]);
}

function verify_test_db_marker(PDO $pdo, string $expectedMarker): string
{
    $dbName = (string) $pdo->query('SELECT DATABASE()')->fetchColumn();
    if ($dbName === '' || strtolower($dbName) === 'final_course') {
        throw new RuntimeException('Refusing to run against empty or final_course database: ' . $dbName);
    }
    $row = $pdo->query('SELECT marker FROM crm_test_marker WHERE id = 1 LIMIT 1')->fetch();
    $actual = is_array($row) ? (string) ($row['marker'] ?? '') : '';
    if ($actual === '' || !hash_equals($expectedMarker, $actual)) {
        throw new RuntimeException('Database marker mismatch in crm_test_marker.');
    }
    return $dbName;
}

final class BarrierResetModel extends AdminUserModel
{
    private bool $signaled = false;
    public int $lockWaitMs = 0;

    public function __construct(PDO $db, private string $barrierDir, private int $workerId)
    {
        parent::__construct($db);
    }

    public function findByIdForUpdate(int $id): ?array
    {
        if ($this->workerId === 1 && !$this->signaled) {
            $holderLocked = $this->barrierDir . '/holder_locked';
            $waiterEntering = $this->barrierDir . '/waiter_entering';
            $deadline = microtime(true) + 5.0;
            while (!is_file($holderLocked)) {
                if (microtime(true) >= $deadline) {
                    throw new RuntimeException('Timed out waiting for holder lock.');
                }
                usleep(5000);
            }
            $this->signaled = true;
            file_put_contents($waiterEntering, (string) microtime(true), LOCK_EX);
            $start = microtime(true);
            $row = parent::findByIdForUpdate($id);
            $this->lockWaitMs = (int) round((microtime(true) - $start) * 1000);
            return $row;
        }
        return parent::findByIdForUpdate($id);
    }

    public function applyPasswordReset(int $id, string $passwordHash): int
    {
        if ($this->workerId === 0) {
            $holderLocked = $this->barrierDir . '/holder_locked';
            $waiterEntering = $this->barrierDir . '/waiter_entering';
            file_put_contents($holderLocked, (string) microtime(true), LOCK_EX);
            $deadline = microtime(true) + 5.0;
            while (!is_file($waiterEntering)) {
                if (microtime(true) >= $deadline) {
                    throw new RuntimeException('Timed out waiting for waiter worker.');
                }
                usleep(5000);
            }
            usleep(180000);
        }
        return parent::applyPasswordReset($id, $passwordHash);
    }
}

function send_test_reset(string $to, string $name, string $pw): bool
{
    return send_password_reset_email($to, $name, $pw, [
        'host' => getenv('SMTP_HOST') ?: '127.0.0.1',
        'port' => (int) (getenv('SMTP_PORT') ?: 1025),
        'encryption' => 'none',
        'username' => '',
        'password' => '',
        'from_address' => 'ci@example.test',
        'from_name' => 'Quản lý khách hàng (CRM)',
    ]);
}

$args = array_slice($argv, 1);
$mode = $args[0] ?? 'main';

if ($mode === '--worker-reset') {
    $pdo = admin_users_test_pdo();
    verify_test_db_marker($pdo, $expectedMarker);
    $userId = (int) ($args[1] ?? 0);
    $barrierDir = (string) ($args[2] ?? '');
    $workerId = (int) ($args[3] ?? 0);
    $sentCount = 0;
    $model = new BarrierResetModel($pdo, $barrierDir, $workerId);
    $ctrl = new AdminUsersController($model, static function (string $to, string $name, string $pw) use (&$sentCount): bool {
        $sentCount++;
        return !getenv('MAILPIT_URL') || send_test_reset($to, $name, $pw);
    });
    try {
        $ctrl->resetPassword($userId);
        echo json_encode(['status' => 200, 'sent' => $sentCount, 'wait_ms' => $model->lockWaitMs], JSON_THROW_ON_ERROR);
    } catch (ApiException $error) {
        echo json_encode(['status' => $error->status, 'sent' => $sentCount, 'wait_ms' => $model->lockWaitMs], JSON_THROW_ON_ERROR);
    }
    exit(0);
}

if ($mode === '--worker-session') {
    $pdo = admin_users_test_pdo();
    verify_test_db_marker($pdo, $expectedMarker);
    $step = (string) ($args[1] ?? '');
    $sessionDir = (string) ($args[2] ?? '');
    $sessionId = (string) ($args[3] ?? '');
    $userId = (int) ($args[4] ?? 0);
    ini_set('session.save_path', $sessionDir);
    if ($sessionId !== '') {
        session_id($sessionId);
    }
    if ($step === 'login') {
        $stmt = $pdo->prepare('SELECT id, email, name, avatar, status, session_version FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $userId]);
        $row = $stmt->fetch();
        login_user_session($row, '2026-12-26 10:00');
        echo json_encode(['sid' => session_id(), 'role' => $_SESSION['user']['role'] ?? null], JSON_THROW_ON_ERROR);
        exit(0);
    }
    if ($step === 'login-admin') {
        login_admin_session(['id' => 1, 'login_id' => 'admin001'], '2026-12-26 10:00');
        echo json_encode(['sid' => session_id(), 'role' => $_SESSION['admin']['role'] ?? null], JSON_THROW_ON_ERROR);
        exit(0);
    }
    if ($step === 'check-user') {
        $auth = current_auth($pdo);
        echo json_encode(['authenticated' => $auth !== null, 'role' => $auth['role'] ?? null], JSON_THROW_ON_ERROR);
        exit(0);
    }
    if ($step === 'require-admin') {
        try {
            $auth = require_admin_auth($pdo);
            echo json_encode(['status' => 200, 'role' => $auth['role']], JSON_THROW_ON_ERROR);
        } catch (ApiException $error) {
            echo json_encode(['status' => $error->status, 'reason' => $error->errors['reason'] ?? null], JSON_THROW_ON_ERROR);
        }
        exit(0);
    }
    if ($step === 'logout') {
        destroy_app_session();
        echo json_encode(['logged_out' => true], JSON_THROW_ON_ERROR);
        exit(0);
    }
    exit(1);
}

$assertions = 0;
function ok(bool $cond, string $label, string $detail = ''): void
{
    global $assertions;
    if (!$cond) {
        throw new RuntimeException('[FAIL] ' . $label . ($detail !== '' ? " ({$detail})" : ''));
    }
    $assertions++;
    echo "[PASS] {$label}\n";
}

function same(mixed $expected, mixed $actual, string $label): void
{
    ok($expected === $actual, $label, 'expected=' . json_encode($expected) . ', actual=' . json_encode($actual));
}

function expectApiException(callable $fn, int $status, string $label, ?string $expectedMsg = null): ApiException
{
    try {
        $fn();
    } catch (ApiException $error) {
        same($status, $error->status, "{$label} (HTTP {$status})");
        if ($expectedMsg !== null) {
            same($expectedMsg, $error->getMessage(), "{$label} (message)");
        }
        return $error;
    }
    ok(false, $label, "Expected ApiException {$status} but succeeded");
    exit(1);
}

function runSubprocess(array $cmd, array $env): string
{
    $spec = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']];
    $proc = proc_open($cmd, $spec, $pipes, null, $env);
    if (!is_resource($proc)) {
        throw new RuntimeException('Failed to spawn subprocess.');
    }
    fclose($pipes[0]);
    $stdout = (string) stream_get_contents($pipes[1]);
    $stderr = (string) stream_get_contents($pipes[2]);
    fclose($pipes[1]);
    fclose($pipes[2]);
    $exit = proc_close($proc);
    if ($exit !== 0) {
        throw new RuntimeException("Subprocess failed (exit={$exit}): {$stderr}");
    }
    return trim($stdout);
}

$pdo = admin_users_test_pdo();
$dbName = verify_test_db_marker($pdo, $expectedMarker);

$http = getenv('CRM_TEST_BASE_URL') !== false && getenv('CRM_TEST_BASE_URL') !== '';
if ($http) {
    require_once __DIR__ . '/http_helpers.php';
    verify_http_marker($expectedMarker);
}
$adminId = null;
$runTag = 't31_' . bin2hex(random_bytes(5));
$tmpRoot = rtrim(sys_get_temp_dir(), '/\\') . '/crm_admin_users_' . $runTag;
$avatarDir = $tmpRoot . '/avatar';
$sessionDir = $tmpRoot . '/sessions';
$barrierDir = $tmpRoot . '/barrier';
$errorLogPath = $tmpRoot . '/php_error.log';
mkdir($avatarDir, 0755, true);
mkdir($sessionDir, 0755, true);
mkdir($barrierDir, 0755, true);

putenv("CRM_AVATAR_STORAGE_DIR={$avatarDir}");
$baseEnv = array_merge($_ENV, getenv() ?: [], [
    'CRM_RUN_DB_TESTS' => '1',
    'CRM_TEST_DB_MARKER' => $expectedMarker,
    'CRM_AVATAR_STORAGE_DIR' => $avatarDir,
]);

$createdUserIds = [];
$createdCustomerIds = [];

try {
    // 1. Validate password generator (100 samples)
    for ($i = 0; $i < 100; $i++) {
        $pw = generate_temporary_password(10);
        if (strlen($pw) !== 10 || !preg_match('/[A-Z]/', $pw) || !preg_match('/[a-z]/', $pw) || !preg_match('/[0-9]/', $pw)) {
            ok(false, 'generate_temporary_password generates 10 chars with 3 groups');
        }
    }
    ok(true, 'generate_temporary_password generates 10 chars with upper, lower, digit (100 samples)');

    // 2. Validate filter & mutation rules (422)
    expectApiException(fn() => admin_user_list_filters(['status' => '9']), 422, 'invalid status 9');
    expectApiException(fn() => admin_user_list_filters(['reset_requested' => '2']), 422, 'invalid reset_requested');
    expectApiException(fn() => admin_user_list_filters(['per_page' => '50']), 422, 'invalid per_page');
    expectApiException(fn() => admin_user_list_filters(['page' => '0']), 422, 'invalid page 0');
    expectApiException(fn() => admin_user_list_filters(['q' => str_repeat('a', 101)]), 422, 'q > 100 chars');
    expectApiException(fn() => admin_user_validate_mutation(['action' => 'hack', 'id' => 1]), 422, 'invalid action');
    expectApiException(fn() => admin_user_validate_mutation(['action' => 'lock', 'id' => 0]), 422, 'invalid id 0');

    // 3. Seed isolated fixture users (22 rows to test >20 pagination)
    $oldPasswordPlain = 'OldPass@123';
    $oldPasswordHash = password_hash($oldPasswordPlain, PASSWORD_DEFAULT);
    $insertUser = $pdo->prepare(
        'INSERT INTO users (email, password, name, avatar, status, activation_token, token_expired, reset_requested, reset_requested_at, updated, created)
         VALUES (:email, :password, :name, :avatar, :status, \'\', NULL, :reset_requested, :reset_requested_at, :updated, :created)'
    );

    $seedUser = function (string $suffix, string $name, int $status, int $reset, string $created, string $avatar = '') use ($pdo, $insertUser, $runTag, $oldPasswordHash, &$createdUserIds): int {
        $email = "{$runTag}.{$suffix}@example.test";
        $insertUser->execute([
            'email' => $email,
            'password' => $oldPasswordHash,
            'name' => $name,
            'avatar' => $avatar,
            'status' => $status,
            'reset_requested' => $reset,
            'reset_requested_at' => $reset === 1 ? $created : null,
            'updated' => $created,
            'created' => $created,
        ]);
        $id = (int) $pdo->lastInsertId();
        $createdUserIds[] = $id;
        return $id;
    };

    $sentinelFile = $avatarDir . '/sentinel_keep.png';
    $withCustomerAvatar = "{$runTag}_cust.png";
    $emptyUserAvatar = "{$runTag}_empty.png";
    file_put_contents($sentinelFile, 'sentinel');
    file_put_contents($avatarDir . '/' . $withCustomerAvatar, 'img-cust');
    file_put_contents($avatarDir . '/' . $emptyUserAvatar, 'img-empty');

    $activeId = $seedUser('active', 'Nguyen Active Alpha', 1, 0, '2026-12-20 10:00:00');
    $resetId = $seedUser('reset', 'Tran Reset Beta', 1, 1, '2026-12-21 11:30:00');
    $raceId = $seedUser('race', 'Le Race Gamma', 1, 1, '2026-12-21 12:00:00');
    $pendingId = $seedUser('pending', 'Pham Pending 100% _Z', 0, 0, '2026-12-22 08:15:00');
    $lockedId = $seedUser('locked', 'Do Locked Delta', 2, 0, '2026-12-22 09:00:00');
    $hasCustId = $seedUser('hascust', 'Ho With Customer', 1, 0, '2026-12-22 10:00:00', $withCustomerAvatar);
    $emptyDelId = $seedUser('emptydel', 'Vu Empty Delete', 1, 0, '2026-12-22 11:00:00', $emptyUserAvatar);

    for ($i = 1; $i <= 15; $i++) {
        $minute = str_pad((string) $i, 2, '0', STR_PAD_LEFT);
        $seedUser("bulk{$i}", "Bulk User {$i}", 1, 0, "2026-12-19 09:{$minute}:00");
    }

    $custStmt = $pdo->prepare(
        'INSERT INTO customers (user_id, code, name, customer_type, email) VALUES (:uid, :code, :name, 1, :email)'
    );
    $custStmt->execute([
        'uid' => $hasCustId,
        'code' => 'T31KH01',
        'name' => 'Fixture Customer',
        'email' => "{$runTag}.kh1@example.test",
    ]);
    $createdCustomerIds[] = (int) $pdo->lastInsertId();

    $model = new AdminUserModel($pdo);
    $ctrl = new AdminUsersController($model, static fn(): bool => true);

    // 4. Auth checks via subprocesses (guest, User, Admin, after logout)
    $guestAuth = json_decode(runSubprocess([PHP_BINARY, __FILE__, '--worker-session', 'require-admin', $sessionDir, '', '0'], $baseEnv), true, 512, JSON_THROW_ON_ERROR);
    same(403, $guestAuth['status'], 'Guest require_admin_auth returns 403');
    same('session_required', $guestAuth['reason'], 'Guest reason is session_required');

    $userLogin = json_decode(runSubprocess([PHP_BINARY, __FILE__, '--worker-session', 'login', $sessionDir, '', (string) $activeId], $baseEnv), true, 512, JSON_THROW_ON_ERROR);
    $userSid = (string) $userLogin['sid'];
    $userOnAdmin = json_decode(runSubprocess([PHP_BINARY, __FILE__, '--worker-session', 'require-admin', $sessionDir, $userSid, '0'], $baseEnv), true, 512, JSON_THROW_ON_ERROR);
    same(403, $userOnAdmin['status'], 'User session require_admin_auth returns 403');
    same('wrong_role', $userOnAdmin['reason'], 'User reason is wrong_role');

    $adminLogin = json_decode(runSubprocess([PHP_BINARY, __FILE__, '--worker-session', 'login-admin', $sessionDir, '', '0'], $baseEnv), true, 512, JSON_THROW_ON_ERROR);
    $adminSid = (string) $adminLogin['sid'];
    $adminOk = json_decode(runSubprocess([PHP_BINARY, __FILE__, '--worker-session', 'require-admin', $sessionDir, $adminSid, '0'], $baseEnv), true, 512, JSON_THROW_ON_ERROR);
    same(200, $adminOk['status'], 'Admin session passes require_admin_auth');
    runSubprocess([PHP_BINARY, __FILE__, '--worker-session', 'logout', $sessionDir, $adminSid, '0'], $baseEnv);
    $afterLogout = json_decode(runSubprocess([PHP_BINARY, __FILE__, '--worker-session', 'require-admin', $sessionDir, $adminSid, '0'], $baseEnv), true, 512, JSON_THROW_ON_ERROR);
    same(403, $afterLogout['status'], 'Logged-out Admin session returns 403');

    // 5. Search, filters, LIKE escape, sort, pagination & SQL total match
    $allFixture = $ctrl->listUsers(['q' => $runTag, 'per_page' => '10', 'page' => '1']);
    $sqlCountAll = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE email LIKE '{$runTag}%'")->fetchColumn();
    same($sqlCountAll, $allFixture['total'], 'Total count matches SQL for 22 fixture users');
    same(10, count($allFixture['items']), 'Default page 1 returns 10 rows');
    same($emptyDelId, $allFixture['items'][0]['id'], 'Sorted created DESC puts newest user first');
    same('2026-12-22 11:00', $allFixture['items'][0]['created'], 'created formatted as Y-m-d H:i');
    ok(!array_key_exists('password', $allFixture['items'][0]), 'Response omits password field');
    ok(!array_key_exists('activation_token', $allFixture['items'][0]), 'Response omits activation_token field');

    ok(!array_key_exists('customer_count', $allFixture['items'][0]), 'No customer counts exposed');
    $page3 = $ctrl->listUsers(['q' => $runTag, 'per_page' => '10', 'page' => '3']);
    same(2, count($page3['items']), 'Page 3 of 22 rows returns 2 rows');
    $per20 = $ctrl->listUsers(['q' => $runTag, 'per_page' => '20', 'page' => '1']);
    same(20, count($per20['items']), 'per_page=20 returns 20 rows');
    $clamped = $ctrl->listUsers(['q' => $runTag, 'per_page' => '20', 'page' => '99']);
    same(2, $clamped['page'], 'Out-of-range page clamps to last page');

    $onlyPending = $ctrl->listUsers(['q' => $runTag, 'status' => '0']);
    same(1, $onlyPending['total'], 'Filter status=0 finds pending user');
    same($pendingId, $onlyPending['items'][0]['id'], 'Pending user ID matches');

    $likeEscape = $ctrl->listUsers(['q' => '100% _Z']);
    same(1, $likeEscape['total'], 'LIKE escapes % and _ literally');
    same($pendingId, $likeEscape['items'][0]['id'], 'Escaped LIKE matches exact user');

    $combined = $ctrl->listUsers(['q' => $runTag, 'status' => '1', 'reset_requested' => '1']);
    same(2, $combined['total'], 'Combined filter status=1 + reset_requested=1 finds 2 users');

    $emptyRes = $ctrl->listUsers(['q' => $runTag . '_does_not_exist']);
    same(0, $emptyRes['total'], 'Non-matching filter returns total=0');
    same([], $emptyRes['items'], 'Non-matching filter returns empty items');

    // 6. Lock / unlock rules + User session invalidation on lock
    expectApiException(fn() => $ctrl->lockUser($pendingId), 409, 'Lock pending user rejected');
    expectApiException(fn() => $ctrl->unlockUser($pendingId), 409, 'Unlock pending user rejected');
    expectApiException(fn() => $ctrl->lockUser($lockedId), 409, 'Lock already-locked user rejected');
    expectApiException(fn() => $ctrl->unlockUser($activeId), 409, 'Unlock already-active user rejected');
    expectApiException(fn() => $ctrl->lockUser(2147483000), 404, 'Lock missing user returns 404');

    $checkBeforeLock = json_decode(runSubprocess([PHP_BINARY, __FILE__, '--worker-session', 'check-user', $sessionDir, $userSid, '0'], $baseEnv), true, 512, JSON_THROW_ON_ERROR);
    same(true, $checkBeforeLock['authenticated'], 'User session active before lock');

    $idleLogin = json_decode(runSubprocess([PHP_BINARY, __FILE__, '--worker-session', 'login', $sessionDir, '', (string) $activeId], $baseEnv), true, 512, JSON_THROW_ON_ERROR);
    $lockRes = $ctrl->lockUser($activeId);
    same(2, $lockRes['status'], 'Lock transitions user 1 -> 2');

    $checkAfterLock = json_decode(runSubprocess([PHP_BINARY, __FILE__, '--worker-session', 'check-user', $sessionDir, $userSid, '0'], $baseEnv), true, 512, JSON_THROW_ON_ERROR);
    same(false, $checkAfterLock['authenticated'], 'Locked user session invalidated immediately on next check');

    $unlockRes = $ctrl->unlockUser($activeId);
    same(1, $unlockRes['status'], 'Unlock transitions user 2 -> 1');

    $checkAfterUnlock = json_decode(runSubprocess([PHP_BINARY, __FILE__, '--worker-session', 'check-user', $sessionDir, $userSid, '0'], $baseEnv), true, 512, JSON_THROW_ON_ERROR);
    same(false, $checkAfterUnlock['authenticated'], 'Unlocked user still must log in again');

    $idleSession = json_decode(runSubprocess([PHP_BINARY, __FILE__, '--worker-session', 'check-user', $sessionDir, $idleLogin['sid'], '0'], $baseEnv), true, 512, JSON_THROW_ON_ERROR);
    same(false, $idleSession['authenticated'], 'Idle session revoked after lock and unlock');

    if ($http) {
        $admin = $user = [];
        $pdo->prepare('INSERT INTO admins (login_id,password) VALUES (?,?)')->execute([$runTag, $oldPasswordHash]);
        $adminId = (int) $pdo->lastInsertId();
        $login = static function (array &$cookies, string $identifier, string $password): int {
            return request('POST', 'login.php', $cookies, compact('identifier', 'password'))[0];
        };
        same(200, $login($admin, $runTag, $oldPasswordPlain), 'HTTP Admin login');
        $adminMarker = request('GET', 'session.php', $admin)[1]['data']['session_marker'];
        ok(preg_match('/^[0-9a-f]{32}$/D', $adminMarker) === 1, 'Admin session has a public marker');
        ok(request('GET', 'session.php', $admin)[1]['data']['session_marker'] === $adminMarker, 'Admin marker stable within session');
        same(200, $login($user, "{$runTag}.active@example.test", $oldPasswordPlain), 'HTTP User login');
        $endpoint = 'users.php';
        $lock = ['action' => 'lock', 'id' => $activeId];
        same(403, request('GET', $endpoint, $user)[0], 'User GET forbidden');
        $userToken = request('GET', 'csrf.php', $user)[1]['data']['csrf_token'];
        same(403, request('POST', $endpoint, $user, $lock, $userToken)[0], 'User POST forbidden');
        [$status, $list] = request('GET', "users.php?q=$runTag", $admin);
        same(200, $status, 'Admin GET');
        same($sqlCountAll, $list['data']['total'], 'HTTP count matches SQL');
        ok(!array_key_exists('customer_count', $list['data']['items'][0]), 'HTTP omits customer count');
        foreach ([null, 'wrong'] as $invalid) {
            [$status, $error] = request('POST', $endpoint, $admin, $lock, $invalid);
            same(403, $status, 'Missing or wrong CSRF forbidden');
            same('invalid_csrf', $error['errors']['reason'], 'Rejected by CSRF check');
        }
        $csrf = request('GET', 'csrf.php', $admin)[1]['data']['csrf_token'];
        foreach (['lock' => 2, 'unlock' => 1] as $action => $expected) {
            $body = ['action' => $action, 'id' => $activeId];
            same(200, request('POST', $endpoint, $admin, $body, $csrf)[0], "Admin $action");
            same($expected, (int) $pdo->query("SELECT status FROM users WHERE id=$activeId")->fetchColumn(), "SQL after $action");
        }
        same(401, request('GET', 'session.php', $user)[0], 'Idle User must log in again');
        $deleteId = $seedUser('httpdelete', 'HTTP Delete', 1, 0, '2026-12-22 11:00:00');
        $delete = ['action' => 'delete', 'id' => $deleteId];
        same(403, request('POST', $endpoint, $admin, $delete)[0], 'HTTP delete requires CSRF');
        $protected = ['action' => 'delete', 'id' => $hasCustId];
        [$status, $error] = request('POST', $endpoint, $admin, $protected, $csrf);
        same(409, $status, 'HTTP delete blocked by customer');
        same(ADMIN_USER_HAS_CUSTOMERS_MESSAGE, $error['message'], 'HTTP delete explains customer constraint');
        same(1, (int) $pdo->query("SELECT COUNT(*) FROM customers WHERE user_id=$hasCustId")->fetchColumn(), 'Customer retained');
        [$status, $deleted] = request('POST', $endpoint, $admin, $delete, $csrf);
        same(200, $status, 'HTTP delete empty user');
        same($deleteId, $deleted['data']['id'], 'HTTP delete returns the correct ID');
        same(0, (int) $pdo->query("SELECT COUNT(*) FROM users WHERE id=$deleteId")->fetchColumn(), 'HTTP delete committed');
        same(404, request('POST', $endpoint, $admin, $delete, $csrf)[0], 'HTTP repeated delete returns 404');

        $unrequested = ['action' => 'reset_password', 'id' => $activeId];
        same(409, request('POST', $endpoint, $admin, $unrequested, $csrf)[0], 'HTTP reset requires a pending request');
        same(200, request('POST', 'logout.php', $admin)[0], 'Admin logout');
        same(403, request('GET', $endpoint, $admin)[0], 'GET after logout forbidden');
        same(403, request('POST', $endpoint, $admin, $lock, $csrf)[0], 'POST after logout forbidden');
    }

    // 7. Delete constraints + avatar cleanup
    expectApiException(fn() => $ctrl->deleteUser($hasCustId), 409, 'Delete user with customer blocked', ADMIN_USER_HAS_CUSTOMERS_MESSAGE);
    same(true, is_file($avatarDir . '/' . $withCustomerAvatar), 'Avatar preserved when delete blocked by customer');
    $stillExists = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE id = {$hasCustId}")->fetchColumn();
    same(1, $stillExists, 'User row preserved when delete blocked by customer');

    $sharedId = $seedUser('shared', 'Shared Avatar', 1, 0, '2026-12-22 11:00:00', $emptyUserAvatar);
    $ctrl->deleteUser($sharedId);
    same(true, is_file($avatarDir . '/' . $emptyUserAvatar), 'First deletion preserves shared avatar');
    same($emptyUserAvatar, $pdo->query("SELECT avatar FROM users WHERE id=$emptyDelId")->fetchColumn(), 'Other avatar reference intact');

    $ctrl->deleteUser($emptyDelId);
    $deletedCheck = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE id = {$emptyDelId}")->fetchColumn();
    same(0, $deletedCheck, 'Empty user deleted from DB');
    same(false, is_file($avatarDir . '/' . $emptyUserAvatar), 'Deleted user avatar file removed');
    same(true, is_file($sentinelFile), 'Sentinel avatar file untouched');

    $blocked = 'blocked.png';
    mkdir($avatarDir . '/' . $blocked);
    $blockedId = $seedUser('blocked', 'Avatar cleanup', 1, 0, '2026-12-22 11:00:00', $blocked);
    $deleted = $ctrl->deleteUser($blockedId);
    same(true, $deleted['avatar_cleanup_pending'] ?? false, 'Failed file removal reported after commit');
    same(0, (int) $pdo->query("SELECT COUNT(*) FROM users WHERE id=$blockedId")->fetchColumn(), 'Deletion remains committed');

    // 8. Reset password guards, failure rollback + safe error_log
    expectApiException(fn() => $ctrl->resetPassword($activeId), 409, 'Reset user without flag rejected', ADMIN_USER_RESET_ALREADY_HANDLED_MESSAGE);

    $prevErrorLog = ini_get('error_log');
    ini_set('error_log', $errorLogPath);
    $capturedFailPassword = '';
    $failingCtrl = new AdminUsersController($model, static function (string $to, string $name, string $pw) use (&$capturedFailPassword): bool {
        $capturedFailPassword = $pw;
        log_mail_failure($to, 'simulated smtp failure');
        return false;
    });
    expectApiException(fn() => $failingCtrl->resetPassword($resetId), 502, 'Reset mail failure returns 502', ADMIN_USER_RESET_MAIL_FAILED_MESSAGE);
    ini_set('error_log', (string) $prevErrorLog);

    $afterFailRow = $pdo->query("SELECT password, reset_requested FROM users WHERE id = {$resetId}")->fetch();
    same(1, (int) $afterFailRow['reset_requested'], 'Failed mail rolls back reset_requested to 1');
    same(true, password_verify($oldPasswordPlain, (string) $afterFailRow['password']), 'Failed mail rolls back password hash to old password');
    same(false, password_verify($capturedFailPassword, (string) $afterFailRow['password']), 'Failed mail does not persist temporary password');
    $logText = is_file($errorLogPath) ? (string) file_get_contents($errorLogPath) : '';
    same(false, str_contains($logText, $capturedFailPassword), 'Error log does not leak temporary password');

    // 9. Reset retry success (uses real Mailpit SMTP when MAILPIT_URL is set)
    $mailpitUrl = trim((string) (getenv('MAILPIT_URL') ?: ''));
    $issuedPassword = '';
    if ($mailpitUrl !== '') {
        $targetEmail = "{$runTag}.reset@example.test";
        if ($http) {
            same(200, $login($admin, $runTag, $oldPasswordPlain), 'Admin login for HTTP reset');
            $newMarker = request('GET', 'session.php', $admin)[1]['data']['session_marker'];
            ok(is_string($newMarker) && $newMarker !== $adminMarker, 'Same Admin receives new marker on login');
            $csrf = request('GET', 'csrf.php', $admin)[1]['data']['csrf_token'];
            $reset = ['action' => 'reset_password', 'id' => $resetId];
            same(403, request('POST', $endpoint, $admin, $reset, 'wrong')[0], 'HTTP reset rejects bad CSRF');
            [$status, $response] = request('POST', $endpoint, $admin, $reset, $csrf);
            same(200, $status, 'HTTP reset delivered via SMTP');
            same("Đã gửi mật khẩu mới tới {$targetEmail}.", $response['message'], 'HTTP reset confirmation');
            $resetRes = $response['data'];
            same($resetId, $resetRes['id'], 'HTTP reset returns the correct ID');
            same(409, request('POST', $endpoint, $admin, $reset, $csrf)[0], 'HTTP repeated reset rejected');
        } else {
            $smtpCtrl = new AdminUsersController($model, 'send_test_reset');
            $resetRes = $smtpCtrl->resetPassword($resetId);
        }
        same(0, $resetRes['reset_requested'], 'Retry reset via Mailpit clears flag to 0');

        $matched = null;
        for ($try = 0; $try < 10; $try++) {
            $listJson = file_get_contents(rtrim($mailpitUrl, '/') . '/api/v1/messages');
            $messages = json_decode((string) $listJson, true)['messages'] ?? [];
            foreach ($messages as $m) {
                $toList = array_map(static fn($t) => strtolower((string) ($t['Address'] ?? '')), $m['To'] ?? []);
                if (in_array(strtolower($targetEmail), $toList, true)) {
                    $matched = $m;
                    break 2;
                }
            }
            usleep(300000);
        }
        ok(is_array($matched), 'Mailpit received password reset email');
        same('[Quản lý khách hàng (CRM)] Mật khẩu mới của bạn', (string) ($matched['Subject'] ?? ''), 'Reset email subject matches spec');
        $detailJson = file_get_contents(rtrim($mailpitUrl, '/') . '/api/v1/message/' . rawurlencode((string) $matched['ID']));
        $detail = json_decode((string) $detailJson, true);
        $textBody = (string) ($detail['Text'] ?? '');
        ok(str_contains($textBody, 'Hồ sơ'), 'Reset email reminds user to change password at Hồ sơ');
        ok(preg_match('/Mật khẩu mới:\s*([A-Za-z0-9]{10})\b/u', $textBody, $match) === 1, 'Reset email contains 10-char password');
        foreach ([$textBody, strip_tags($detail['HTML'] ?? '')] as $body) {
            foreach (['Theo yêu cầu của bạn, quản trị viên đã cấp lại mật khẩu.',
                'Hãy đăng nhập và đổi mật khẩu ngay tại màn hình Hồ sơ.',
                'Nếu bạn không yêu cầu, hãy liên hệ quản trị viên.'] as $line) {
                ok(str_contains($body, $line), 'No2 reset mail template');
            }
        }
        $issuedPassword = $match[1];
        if ($http) {
            ok(!str_contains(json_encode($response), $issuedPassword), 'HTTP response omits temporary password');
        }
    } else {
        $stubCtrl = new AdminUsersController($model, static function (string $to, string $name, string $pw) use (&$issuedPassword): bool {
            $issuedPassword = $pw;
            return true;
        });
        $resetRes = $stubCtrl->resetPassword($resetId);
        same(0, $resetRes['reset_requested'], 'Retry reset clears flag to 0');
    }

    ok(strlen($issuedPassword) === 10 && preg_match('/[A-Z]/', $issuedPassword) && preg_match('/[a-z]/', $issuedPassword) && preg_match('/[0-9]/', $issuedPassword), 'Issued password has 10 chars with 3 groups');
    ok(!str_contains(json_encode($resetRes), $issuedPassword), 'JSON response does not leak temporary password');
    $afterResetRow = $pdo->query("SELECT password, reset_requested FROM users WHERE id = {$resetId}")->fetch();
    same(0, (int) $afterResetRow['reset_requested'], 'DB reset_requested is 0 after commit');
    same(false, password_verify($oldPasswordPlain, (string) $afterResetRow['password']), 'Old password fails after reset');
    same(true, password_verify($issuedPassword, (string) $afterResetRow['password']), 'New password passes password_verify');

    if ($http) {
        $email = "{$runTag}.reset@example.test";
        same(401, $login($user, $email, $oldPasswordPlain), 'HTTP rejects old password');
        same(200, $login($user, $email, $issuedPassword), 'HTTP accepts new password');
    }

    // 10. Two concurrent Admins resetting the same user -> only 1 succeeds and sends 1 mail
    $spec = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']];
    $p0 = proc_open([PHP_BINARY, __FILE__, '--worker-reset', (string) $raceId, $barrierDir, '0'], $spec, $pipes0, null, $baseEnv);
    $p1 = proc_open([PHP_BINARY, __FILE__, '--worker-reset', (string) $raceId, $barrierDir, '1'], $spec, $pipes1, null, $baseEnv);
    fclose($pipes0[0]);
    fclose($pipes1[0]);
    $out0 = (string) stream_get_contents($pipes0[1]);
    $out1 = (string) stream_get_contents($pipes1[1]);
    $err0 = (string) stream_get_contents($pipes0[2]);
    $err1 = (string) stream_get_contents($pipes1[2]);
    fclose($pipes0[1]); fclose($pipes0[2]);
    fclose($pipes1[1]); fclose($pipes1[2]);
    $exit0 = proc_close($p0);
    $exit1 = proc_close($p1);
    same(0, $exit0, "Worker 0 exited cleanly ({$err0})");
    same(0, $exit1, "Worker 1 exited cleanly ({$err1})");

    $r0 = json_decode($out0, true, 512, JSON_THROW_ON_ERROR);
    $r1 = json_decode($out1, true, 512, JSON_THROW_ON_ERROR);
    $statuses = [$r0['status'], $r1['status']];
    sort($statuses);
    same([200, 409], $statuses, 'Concurrent reset yields exactly one 200 and one 409');
    same(1, $r0['sent'] + $r1['sent'], 'Concurrent reset sends exactly 1 email');
    ok($r1['wait_ms'] >= 120, "Worker 1 waited on InnoDB FOR UPDATE lock ({$r1['wait_ms']}ms)");

    if ($mailpitUrl !== '') {
        $inbox = file_get_contents(rtrim($mailpitUrl, '/') . '/api/v1/messages');
        $count = 0;
        foreach (json_decode($inbox, true, 512, JSON_THROW_ON_ERROR)['messages'] as $message) {
            if (in_array("{$runTag}.race@example.test", array_column($message['To'], 'Address'), true)) {
                $count++;
            }
        }
        same(1, $count, 'Mailpit received one message from concurrent reset workers');
    }

} finally {
    if ($adminId !== null) {
        $pdo->prepare('DELETE FROM admins WHERE id = ?')->execute([$adminId]);
    }
    if ($createdCustomerIds !== []) {
        $ph = implode(',', array_fill(0, count($createdCustomerIds), '?'));
        $pdo->prepare("DELETE FROM customers WHERE id IN ({$ph})")->execute($createdCustomerIds);
    }
    if ($createdUserIds !== []) {
        $ph = implode(',', array_fill(0, count($createdUserIds), '?'));
        $pdo->prepare("DELETE FROM users WHERE id IN ({$ph})")->execute($createdUserIds);
    }
    if (is_dir($tmpRoot)) {
        $cleanupFailed = false;
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($tmpRoot, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($it as $entry) {
            $path = $entry->getPathname();
            $removed = $entry->isDir() && !$entry->isLink() ? rmdir($path) : unlink($path);
            if (!$removed) {
                $cleanupFailed = true;
            }
        }
        if (!rmdir($tmpRoot) || $cleanupFailed) {
            throw new RuntimeException("Fixture cleanup failed for run $runTag");
        }
    }
}

echo "ALL PASSED: {$assertions} assertions on DB {$dbName}\n";
