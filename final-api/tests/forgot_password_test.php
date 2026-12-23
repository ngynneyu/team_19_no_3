<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

if (getenv('CRM_RUN_DB_TESTS') !== '1') {
    fwrite(STDERR, "Refusing to run DB tests: set CRM_RUN_DB_TESTS=1 and CRM_TEST_DB_MARKER on an isolated test DB.
");
    exit(1);
}

$expectedMarker = trim((string) (getenv('CRM_TEST_DB_MARKER') ?: ''));
if ($expectedMarker === '') {
    fwrite(STDERR, "Refusing to run DB tests: CRM_TEST_DB_MARKER is required.
");
    exit(1);
}

require_once __DIR__ . '/../app/common/api.php';
require_once __DIR__ . '/../app/common/db.php';
require_once __DIR__ . '/../app/common/session.php';
require_once __DIR__ . '/../app/model/forgot_password.php';
require_once __DIR__ . '/../app/controller/forgot_password.php';

function assert_test_db_marker(PDO $pdo, string $expected): string
{
    $dbName = (string) $pdo->query('SELECT DATABASE()')->fetchColumn();
    if ($dbName === '') {
        throw new RuntimeException('Refusing to run DB tests: no active database selected.');
    }
    try {
        $stmt = $pdo->prepare('SELECT marker FROM crm_test_marker WHERE id = 1 LIMIT 1');
        $stmt->execute();
        $actual = $stmt->fetchColumn();
    } catch (PDOException $e) {
        throw new RuntimeException("Refusing to run DB tests on '{$dbName}': missing table crm_test_marker.", 0, $e);
    }
    if (!is_string($actual) || !hash_equals($expected, $actual)) {
        throw new RuntimeException("Refusing to run DB tests on '{$dbName}': crm_test_marker mismatch.");
    }
    return $dbName;
}

if (($argv[1] ?? '') === '--worker') {
    try {
        assert_test_db_marker(db(), $expectedMarker);
    } catch (Throwable $guardError) {
        fwrite(STDERR, $guardError->getMessage() . "
");
        exit(1);
    }

    $payloadFile = $argv[2] ?? '';
    $req = json_decode((string) file_get_contents($payloadFile), true, 512, JSON_THROW_ON_ERROR);

    if (!empty($req['session_id'])) {
        session_name('CRM_SID');
        session_id((string) $req['session_id']);
    }
    if (!empty($req['session_id_out_file'])) {
        $sidOutFile = (string) $req['session_id_out_file'];
        register_shutdown_function(static function () use ($sidOutFile): void {
            if (session_status() === PHP_SESSION_ACTIVE && session_id() !== '') {
                file_put_contents($sidOutFile, session_id());
            }
        });
    }

    $nowTs = isset($req['now_ts']) ? (int) $req['now_ts'] : time();
    $mode = (string) ($req['mode'] ?? 'submit');
    $controller = new ForgotPasswordController(new ForgotPasswordModel(db()), static fn(): int => $nowTs);

    set_exception_handler(static function (Throwable $e): void {
        if ($e instanceof ApiException) {
            json_response(false, $e->getMessage(), null, $e->status, $e->errors);
        }
        fwrite(STDERR, (string) $e . "
");
        json_response(false, 'Server error', null, 500);
    });

    if ($mode === 'csrf_issue') {
        json_response(true, 'OK', ['csrf_token' => csrf_token()], 200);
    }
    if ($mode === 'csrf_submit') {
        if (array_key_exists('csrf_header', $req)) {
            $_SERVER['HTTP_X_CSRF_TOKEN'] = (string) $req['csrf_header'];
        } else {
            unset($_SERVER['HTTP_X_CSRF_TOKEN']);
        }
        require_csrf_token();
    }
    if ($mode === 'attempt_count') {
        start_app_session();
        $list = $_SESSION[FORGOT_PASSWORD_SESSION_KEY] ?? [];
        json_response(true, 'OK', ['count' => is_array($list) ? count($list) : 0, 'attempts' => $list], 200);
    }

    $controller->submit((array) ($req['input'] ?? []));
}

$passed = 0;
function ok(bool $cond, string $label, string $detail = ''): void
{
    global $passed;
    if (!$cond) {
        throw new RuntimeException("FAIL: {$label}" . ($detail !== '' ? " ({$detail})" : ''));
    }
    $passed++;
    echo "OK  {$label}
";
}

function same(mixed $expected, mixed $actual, string $label): void
{
    ok(
        $expected === $actual,
        $label,
        'expected=' . json_encode($expected, JSON_UNESCAPED_UNICODE) . ' actual=' . json_encode($actual, JSON_UNESCAPED_UNICODE)
    );
}

function runWorker(array $payload, string $tmpDir): array
{
    $payloadFile = $tmpDir . '/req_' . bin2hex(random_bytes(4)) . '.json';
    file_put_contents($payloadFile, json_encode($payload, JSON_THROW_ON_ERROR));

    $descriptors = [
        0 => ['pipe', 'r'],
        1 => ['pipe', 'w'],
        2 => ['pipe', 'w'],
    ];
    $proc = proc_open([PHP_BINARY, __FILE__, '--worker', $payloadFile], $descriptors, $pipes, getcwd(), getenv());
    if (!is_resource($proc)) {
        @unlink($payloadFile);
        throw new RuntimeException('Unable to spawn worker process.');
    }
    fclose($pipes[0]);
    $stdout = (string) stream_get_contents($pipes[1]);
    $stderr = (string) stream_get_contents($pipes[2]);
    fclose($pipes[1]);
    fclose($pipes[2]);
    proc_close($proc);
    @unlink($payloadFile);

    $decoded = json_decode($stdout, true);
    if (!is_array($decoded)) {
        throw new RuntimeException("Worker returned non-JSON: stdout={$stdout} stderr={$stderr}");
    }
    $decoded['_raw'] = $stdout;
    return $decoded;
}

function cleanupSessionFile(string $sid): void
{
    if ($sid === '') {
        return;
    }
    $savePath = session_save_path() ?: sys_get_temp_dir();
    $file = rtrim($savePath, '/\\') . '/sess_' . $sid;
    if (is_file($file)) {
        @unlink($file);
    }
}

$pdo = db();
$dbName = assert_test_db_marker($pdo, $expectedMarker);
ok($dbName !== '', 'Xác minh marker DB thử trực tiếp từ DB hợp lệ');

$runId = bin2hex(random_bytes(4));
$tmpDir = rtrim(sys_get_temp_dir(), '/\\') . '/crm_fp_test_' . $runId;
mkdir($tmpDir, 0755, true);

$plainPassword = 'OldPass123!';
$passwordHash = (string) password_hash($plainPassword, PASSWORD_DEFAULT);

$activeEmail = 'fp_act_' . $runId . '@example.test';
$inactiveEmail = 'fp_inact_' . $runId . '@example.test';
$lockedEmail = 'fp_lock_' . $runId . '@example.test';
$unknownEmail = 'fp_unk_' . $runId . '@example.test';
$adminEmail = 'a' . $runId . '@t.vn'; // 14 ký tự, vừa admins.login_id varchar(20)
$otherEmails = [
    'fp_r1_' . $runId . '@example.test',
    'fp_r2_' . $runId . '@example.test',
    'fp_r3_' . $runId . '@example.test',
    'fp_r4_' . $runId . '@example.test',
];

$createdEmails = [$activeEmail, $inactiveEmail, $lockedEmail];
$sessionIds = [];

try {
    // Static safety check: endpoint & model must never invoke mail helpers
    $controllerSrc = (string) file_get_contents(__DIR__ . '/../app/controller/forgot_password.php');
    $modelSrc = (string) file_get_contents(__DIR__ . '/../app/model/forgot_password.php');
    ok(
        !str_contains($controllerSrc, 'send_activation_email')
        && !str_contains($controllerSrc, 'mail.php')
        && !preg_match('/\bmail\s*\(/', $controllerSrc)
        && !preg_match('/\bmail\s*\(/', $modelSrc),
        'Endpoint và model quên mật khẩu không gọi gửi mail'
    );

    // Seed fixtures
    $insUser = $pdo->prepare(
        'INSERT INTO users (email, password, name, avatar, status, activation_token, token_expired, reset_requested, reset_requested_at) '
        . 'VALUES (:email, :password, :name, :avatar, :status, :token, :token_exp, 0, NULL)'
    );
    $insUser->execute([
        'email' => $activeEmail,
        'password' => $passwordHash,
        'name' => 'FP Active',
        'avatar' => '',
        'status' => 1,
        'token' => 'tok_act_' . $runId,
        'token_exp' => null,
    ]);
    $insUser->execute([
        'email' => $inactiveEmail,
        'password' => $passwordHash,
        'name' => 'FP Inactive',
        'avatar' => '',
        'status' => 0,
        'token' => 'tok_inact_' . $runId,
        'token_exp' => date('Y-m-d H:i:s', time() + 86400),
    ]);
    $insUser->execute([
        'email' => $lockedEmail,
        'password' => $passwordHash,
        'name' => 'FP Locked',
        'avatar' => '',
        'status' => 2,
        'token' => '',
        'token_exp' => null,
    ]);

    $insAdmin = $pdo->prepare(
        'INSERT INTO admins (login_id, password, actived_flag, reset_password_token) VALUES (:login_id, :password, 1, NULL)'
    );
    $insAdmin->execute([
        'login_id' => $adminEmail,
        'password' => $passwordHash,
    ]);

    $fetchUser = static function (string $email) use ($pdo): ?array {
        $st = $pdo->prepare('SELECT id, email, password, status, activation_token, reset_requested, reset_requested_at FROM users WHERE email = :e LIMIT 1');
        $st->execute(['e' => $email]);
        $row = $st->fetch();
        return $row === false ? null : $row;
    };
    $fetchAdmin = static function (string $loginId) use ($pdo): ?array {
        $st = $pdo->prepare('SELECT id, login_id, password, actived_flag, reset_password_token, updated FROM admins WHERE login_id = :l LIMIT 1');
        $st->execute(['l' => $loginId]);
        $row = $st->fetch();
        return $row === false ? null : $row;
    };

    $inactiveBefore = $fetchUser($inactiveEmail);
    $lockedBefore = $fetchUser($lockedEmail);
    $adminBefore = $fetchAdmin($adminEmail);

    // 1. CSRF checks
    $sidFileCsrf = $tmpDir . '/sid_csrf.txt';
    $csrfIssue = runWorker(['mode' => 'csrf_issue', 'session_id_out_file' => $sidFileCsrf], $tmpDir);
    $csrfSid = is_file($sidFileCsrf) ? trim((string) file_get_contents($sidFileCsrf)) : '';
    $sessionIds[] = $csrfSid;
    $csrfToken = (string) ($csrfIssue['data']['csrf_token'] ?? '');
    ok($csrfSid !== '' && strlen($csrfToken) >= 32, 'Cấp mã CSRF hợp lệ gắn phiên');

    $missingCsrf = runWorker(['mode' => 'csrf_submit', 'session_id' => $csrfSid, 'input' => ['email' => $activeEmail]], $tmpDir);
    same(403, $missingCsrf['code'], 'Thiếu header CSRF trả 403');
    same('invalid_csrf', $missingCsrf['errors']['reason'] ?? null, 'Thiếu CSRF trả reason invalid_csrf');

    $wrongCsrf = runWorker(['mode' => 'csrf_submit', 'session_id' => $csrfSid, 'csrf_header' => 'wrong_token', 'input' => ['email' => $activeEmail]], $tmpDir);
    same(403, $wrongCsrf['code'], 'Sai header CSRF trả 403');

    $okCsrf = runWorker(['mode' => 'csrf_submit', 'session_id' => $csrfSid, 'csrf_header' => $csrfToken, 'input' => ['email' => $unknownEmail]], $tmpDir);
    same(200, $okCsrf['code'], 'Đúng header CSRF được chấp nhận');

    // 2. Validation (422) does not change DB and does not consume rate-limit quota
    $sidFileVal = $tmpDir . '/sid_val.txt';
    $emptyCases = [
        'thiếu key email' => [],
        'email rỗng' => ['email' => ''],
        'email toàn khoảng trắng' => ['email' => '   '],
        'email null' => ['email' => null],
        'email UTF-8 lỗi' => ['email' => "\xFF"],
    ];
    foreach ($emptyCases as $label => $input) {
        if ($label === 'email UTF-8 lỗi') {
            $caught = null;
            try {
                validate_forgot_password_email(['email' => chr(0xFF)]);
            } catch (ApiException $e) {
                $caught = $e;
            }
            ok($caught instanceof ApiException && $caught->status === 422 && ($caught->errors['email'] ?? '') === 'Hãy nhập email.', "422 {$label}");
            continue;
        }
        $res = runWorker(['session_id' => $csrfSid, 'input' => $input], $tmpDir);
        same(422, $res['code'], "422 {$label}");
        same('Hãy nhập email.', $res['errors']['email'] ?? null, "Thông báo bắt buộc cho {$label}");
    }

    $formatCases = [
        'không có @' => 'admin01',
        'thiếu tên miền' => 'user@',
        'có khoảng trắng' => 'user name@example.test',
        'local-part quá 64 ký tự' => str_repeat('a', 65) . '@example.test',
        'tổng quá 254 ký tự' => str_repeat('a', 64) . '@' . str_repeat('b', 60) . '.' . str_repeat('c', 60) . '.' . str_repeat('d', 60) . '.' . str_repeat('e', 10) . '.test',
        'có ký tự xuống dòng' => "user@example.test
",
    ];
    foreach ($formatCases as $label => $val) {
        $res = runWorker(['session_id' => $csrfSid, 'input' => ['email' => $val]], $tmpDir);
        same(422, $res['code'], "422 sai định dạng: {$label}");
        same('Email không đúng định dạng.', $res['errors']['email'] ?? null, "Thông báo định dạng cho {$label}");
    }

    // Active user must still be untouched after CSRF failures and 422 checks
    $activeAfterInvalid = $fetchUser($activeEmail);
    same(0, (int) $activeAfterInvalid['reset_requested'], 'Email trống/sai/thiếu CSRF không ghi reset_requested');
    same(null, $activeAfterInvalid['reset_requested_at'], 'Email trống/sai/thiếu CSRF không ghi reset_requested_at');

    // 3. Uniform response across all 6 email types (including valid 105-char email)
    $expectedRaw = null;
    $targets = [
        'user hoạt động' => $activeEmail,
        'user chưa kích hoạt' => $inactiveEmail,
        'user bị khóa' => $lockedEmail,
        'email lạ' => $unknownEmail,
        'email hợp lệ dài 105 ký tự' => str_repeat('a', 50) . '@' . str_repeat('b', 41) . '.example.test',
        'admin login_id dạng email' => $adminEmail,
    ];
    foreach ($targets as $label => $email) {
        $sidFile = $tmpDir . '/sid_u_' . md5($label) . '.txt';
        $res = runWorker(['session_id_out_file' => $sidFile, 'input' => ['email' => $email]], $tmpDir);
        if (is_file($sidFile)) {
            $sessionIds[] = trim((string) file_get_contents($sidFile));
        }
        same(200, $res['code'], "Phản hồi HTTP 200 cho {$label}");
        same(FORGOT_PASSWORD_SUCCESS_MESSAGE, $res['message'], "Thông báo đồng nhất cho {$label}");
        same(null, $res['data'], "Không trả thêm data cho {$label}");
        same([], $res['errors'], "Không trả errors cho {$label}");
        if ($expectedRaw === null) {
            $expectedRaw = $res['_raw'];
        } else {
            same($expectedRaw, $res['_raw'], "JSON thô giống hệt nhau cho {$label}");
        }
    }

    // Verify DB state after uniform tests
    $activeAfter1 = $fetchUser($activeEmail);
    same(1, (int) $activeAfter1['reset_requested'], 'User hoạt động được đặt reset_requested = 1');
    ok(is_string($activeAfter1['reset_requested_at']) && $activeAfter1['reset_requested_at'] !== '', 'User hoạt động có reset_requested_at');
    same($passwordHash, $activeAfter1['password'], 'Không đổi mật khẩu user hoạt động');
    same('tok_act_' . $runId, $activeAfter1['activation_token'], 'Không tạo/sửa activation_token');
    ok(password_verify($plainPassword, (string) $activeAfter1['password']), 'Mật khẩu cũ vẫn dùng được');

    same($inactiveBefore, $fetchUser($inactiveEmail), 'User chưa kích hoạt không bị thay đổi DB');
    same($lockedBefore, $fetchUser($lockedEmail), 'User bị khóa không bị thay đổi DB');
    same(null, $fetchUser($unknownEmail), 'Email lạ không tạo dòng users mới');
    same($adminBefore, $fetchAdmin($adminEmail), 'Admin-only login_id dạng email không bị thay đổi bảng admins');
    same(null, $fetchUser($adminEmail), 'Admin-only login_id không tạo dòng users');

    // 4. Repeat request after 2 seconds updates reset_requested_at and keeps flag = 1
    $firstAt = (string) $activeAfter1['reset_requested_at'];
    sleep(2);
    $repeatSidFile = $tmpDir . '/sid_rep.txt';
    $repeatRes = runWorker([
        'session_id_out_file' => $repeatSidFile,
        'input' => ['email' => '  ' . strtoupper($activeEmail) . '  '],
    ], $tmpDir);
    if (is_file($repeatSidFile)) {
        $sessionIds[] = trim((string) file_get_contents($repeatSidFile));
    }
    same(200, $repeatRes['code'], 'Gửi lặp (chữ hoa + khoảng trắng) trả 200');
    $activeAfter2 = $fetchUser($activeEmail);
    $secondAt = (string) $activeAfter2['reset_requested_at'];
    same(1, (int) $activeAfter2['reset_requested'], 'Gửi lặp vẫn giữ reset_requested = 1');
    ok(strtotime($secondAt) > strtotime($firstAt), 'Gửi lặp làm reset_requested_at tăng', "first={$firstAt}, second={$secondAt}");
    ok(password_verify($plainPassword, (string) $activeAfter2['password']), 'Gửi lặp không làm hỏng mật khẩu cũ');

    // 5. Rate limit: 5 requests / 10 minutes per session (even across reloads & different emails)
    $t0 = time() - 700;
    $rlSidFile = $tmpDir . '/sid_rl.txt';
    // Invalid request first should NOT consume quota
    runWorker(['mode' => 'csrf_issue', 'session_id_out_file' => $rlSidFile], $tmpDir);
    $rlSid = is_file($rlSidFile) ? trim((string) file_get_contents($rlSidFile)) : '';
    ok($rlSid !== '', 'Khởi tạo phiên riêng cho test giới hạn');
    $sessionIds[] = $rlSid;
    $rlInvalid = runWorker(['session_id' => $rlSid, 'now_ts' => $t0, 'input' => ['email' => 'bad']], $tmpDir);
    same(422, $rlInvalid['code'], 'Email sai trong phiên giới hạn trả 422');

    // 5 valid requests with different emails at t0
    $emailsBatch = array_merge($otherEmails, [$unknownEmail]);
    foreach ($emailsBatch as $idx => $em) {
        $r = runWorker(['session_id' => $rlSid, 'now_ts' => $t0, 'input' => ['email' => $em]], $tmpDir);
        same(200, $r['code'], 'Lần gửi hợp lệ #' . ($idx + 1) . ' trong cửa sổ 10 phút thành công');
    }

    // 6th request (at t0 + 300, switching to activeEmail) MUST be blocked and NOT extend window or change DB
    $beforeBlockedAt = (string) $fetchUser($activeEmail)['reset_requested_at'];
    sleep(2);
    $blocked300 = runWorker(['session_id' => $rlSid, 'now_ts' => $t0 + 300, 'input' => ['email' => $activeEmail]], $tmpDir);
    same(429, $blocked300['code'], 'Lần 6 ở t0+300 bị chặn HTTP 429');
    same(FORGOT_PASSWORD_RATE_LIMIT_MESSAGE, $blocked300['message'], 'Thông báo chặn đúng đặc tả');
    same($beforeBlockedAt, (string) $fetchUser($activeEmail)['reset_requested_at'], 'Lần bị chặn không cập nhật reset_requested_at');

    $attemptCheck = runWorker(['mode' => 'attempt_count', 'session_id' => $rlSid, 'now_ts' => $t0 + 300], $tmpDir);
    same(5, (int) ($attemptCheck['data']['count'] ?? -1), 'Lần bị chặn không ghi thêm mốc vào phiên');

    // 7th attempt at t0 + 599 still blocked
    $blocked599 = runWorker(['session_id' => $rlSid, 'now_ts' => $t0 + 599, 'input' => ['email' => $activeEmail]], $tmpDir);
    same(429, $blocked599['code'], 'Ở t0+599 vẫn còn trong cửa sổ 10 phút (bị chặn 429)');
    same($beforeBlockedAt, (string) $fetchUser($activeEmail)['reset_requested_at'], 'Ở t0+599 không đổi DB');

    // Independent session at t0 + 599 succeeds immediately
    $indepSidFile = $tmpDir . '/sid_indep.txt';
    $indepRes = runWorker(['session_id_out_file' => $indepSidFile, 'now_ts' => $t0 + 599, 'input' => ['email' => $activeEmail]], $tmpDir);
    if (is_file($indepSidFile)) {
        $sessionIds[] = trim((string) file_get_contents($indepSidFile));
    }
    same(200, $indepRes['code'], 'Phiên độc lập không bị ảnh hưởng bởi phiên đã đạt 5 lần');
    $afterIndepAt = (string) $fetchUser($activeEmail)['reset_requested_at'];
    ok(strtotime($afterIndepAt) > strtotime($beforeBlockedAt), 'Phiên độc lập cập nhật được reset_requested_at');

    // Original session after 600s window expires succeeds again
    sleep(2);
    $afterWindow = runWorker(['session_id' => $rlSid, 'now_ts' => $t0 + 600, 'input' => ['email' => $activeEmail]], $tmpDir);
    same(200, $afterWindow['code'], 'Hết cửa sổ 10 phút (t0+600) gửi lại thành công');
    $afterWindowAt = (string) $fetchUser($activeEmail)['reset_requested_at'];
    ok(strtotime($afterWindowAt) > strtotime($afterIndepAt), 'Sau cửa sổ 10 phút cập nhật lại reset_requested_at');

    echo "
ALL PASSED: {$passed} assertions on DB {$dbName}
";
} finally {
    $delUser = $pdo->prepare('DELETE FROM users WHERE email = :e');
    foreach ($createdEmails as $em) {
        $delUser->execute(['e' => $em]);
    }
    $delAdmin = $pdo->prepare('DELETE FROM admins WHERE login_id = :l');
    $delAdmin->execute(['l' => $adminEmail]);

    foreach (array_unique($sessionIds) as $sid) {
        cleanupSessionFile($sid);
    }
    foreach (glob($tmpDir . '/*') ?: [] as $f) {
        @unlink($f);
    }
    @rmdir($tmpDir);
}
