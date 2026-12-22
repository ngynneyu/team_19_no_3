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

require_once __DIR__ . '/../app/common/api.php';
require_once __DIR__ . '/../app/common/db.php';
require_once __DIR__ . '/../app/common/session.php';
require_once __DIR__ . '/../app/common/upload.php';
require_once __DIR__ . '/../app/common/mail.php';
require_once __DIR__ . '/../app/model/user_register.php';
require_once __DIR__ . '/../app/controller/register.php';

date_default_timezone_set('Asia/Ho_Chi_Minh');

function test_path_within(string $path, string $root): bool
{
    $realPath = realpath($path);
    $realRoot = realpath($root);
    if ($realPath === false || $realRoot === false) {
        return false;
    }
    $normPath = str_replace('\\', '/', $realPath);
    $normRoot = rtrim(str_replace('\\', '/', $realRoot), '/');
    if (PHP_OS_FAMILY === 'Windows') {
        $normPath = strtolower($normPath);
        $normRoot = strtolower($normRoot);
    }
    return $normPath === $normRoot || str_starts_with($normPath, $normRoot . '/');
}

function assert_test_db_marker(PDO $pdo, string $expectedMarker): string
{
    $dbName = (string) $pdo->query('SELECT DATABASE()')->fetchColumn();
    if ($dbName === '') {
        throw new RuntimeException('Refusing to run DB tests: no database selected.');
    }
    try {
        $stmt = $pdo->prepare('SELECT marker FROM crm_test_marker WHERE id = 1 LIMIT 1');
        $stmt->execute();
        $actual = $stmt->fetchColumn();
    } catch (PDOException $e) {
        throw new RuntimeException(
            "Refusing to run DB tests on '{$dbName}': missing table crm_test_marker.",
            0,
            $e
        );
    }
    if (!is_string($actual) || trim($actual) === '' || !hash_equals($expectedMarker, trim($actual))) {
        throw new RuntimeException(
            "Refusing to run DB tests on '{$dbName}': crm_test_marker does not match CRM_TEST_DB_MARKER."
        );
    }
    return $dbName;
}

function assert_isolated_avatar_dir(): string
{
    $dir = trim((string) (getenv('CRM_AVATAR_STORAGE_DIR') ?: ''));
    if ($dir === '' || !is_dir($dir)) {
        throw new RuntimeException('Refusing to run DB tests: CRM_AVATAR_STORAGE_DIR must point to an existing isolated directory.');
    }
    $prodDir = dirname(__DIR__) . '/web/avatar';
    if (test_path_within($dir, $prodDir) || test_path_within($prodDir, $dir)) {
        throw new RuntimeException('Refusing to run DB tests: CRM_AVATAR_STORAGE_DIR must be outside final-api/web/avatar.');
    }
    return $dir;
}

function normalize_guard_path(string $path): string
{
    $real = realpath($path);
    $normalized = str_replace('\\', '/', $real !== false ? $real : $path);
    $normalized = rtrim($normalized, '/');
    if (PHP_OS_FAMILY === 'Windows') {
        $normalized = strtolower($normalized);
    }
    return $normalized;
}

function guard_paths_overlap(string $a, string $b): bool
{
    $na = normalize_guard_path($a);
    $nb = normalize_guard_path($b);
    if ($na === '' || $nb === '') {
        return false;
    }
    return $na === $nb
        || str_starts_with($na, $nb . '/')
        || str_starts_with($nb, $na . '/');
}

function assert_isolated_temp_avatar_dir(): string
{
    $dir = trim((string) (getenv('CRM_AVATAR_TEMP_DIR') ?: ''));
    if ($dir === '' || !is_dir($dir)) {
        throw new RuntimeException('Refusing to run DB tests: CRM_AVATAR_TEMP_DIR must point to an existing isolated directory.');
    }
    $sharedTempDir = rtrim(sys_get_temp_dir(), '/\\') . '/team19_crm_avatar_tmp';
    if (guard_paths_overlap($dir, $sharedTempDir)) {
        throw new RuntimeException('Refusing to run DB tests: CRM_AVATAR_TEMP_DIR must be outside shared team19_crm_avatar_tmp.');
    }
    $prodDir = dirname(__DIR__) . '/web/avatar';
    if (guard_paths_overlap($dir, $prodDir)) {
        throw new RuntimeException('Refusing to run DB tests: CRM_AVATAR_TEMP_DIR must be outside final-api/web/avatar.');
    }
    return $dir;
}

if (($argv[1] ?? '') === '--worker') {
    try {
        assert_test_db_marker(db(), $expectedMarker);
        assert_isolated_avatar_dir();
        assert_isolated_temp_avatar_dir();
    } catch (Throwable $guardError) {
        fwrite(STDERR, $guardError->getMessage() . "\n");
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

    $mailMode = (string) ($req['mail_mode'] ?? 'ok');
    $nowTs = (int) ($req['now_ts'] ?? time());
    $mailLogFile = (string) ($req['mail_log_file'] ?? '');

    $mailer = static function (string $to, string $name, string $token) use ($mailMode, $mailLogFile): bool {
        if ($mailLogFile !== '') {
            file_put_contents($mailLogFile, json_encode(['to' => $to, 'name' => $name, 'token' => $token]) . "\n", FILE_APPEND);
        }
        if ($mailMode === 'throw') {
            throw new RuntimeException('Simulated SMTP exception');
        }
        return $mailMode === 'ok';
    };

    $controller = new RegisterController(new UserRegisterModel(db()), $mailer, static fn(): int => $nowTs);
    $avatarFile = $req['avatar_file'] ?? null;

    try {
        $workerAction = (string) ($req['action'] ?? 'register');
        if ($workerAction === 'validate') {
            $controller->validateStep((array) ($req['input'] ?? []), $avatarFile, false);
        } elseif ($workerAction === 'cancel') {
            $controller->cancelStep((array) ($req['input'] ?? []));
        } else {
            $controller->registerStep((array) ($req['input'] ?? []), $avatarFile, false);
        }
    } catch (ApiException $e) {
        echo json_encode([
            'success' => false,
            'code' => $e->status,
            'message' => $e->getMessage(),
            'data' => null,
            'errors' => (object) $e->errors,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    } catch (Throwable $e) {
        fwrite(STDERR, $e->getMessage() . "\n");
        exit(2);
    }
    exit(0);
}

$passed = 0;
function ok(bool $cond, string $label, string $detail = ''): void
{
    global $passed;
    if (!$cond) {
        throw new RuntimeException("FAIL: {$label}" . ($detail !== '' ? " ({$detail})" : ''));
    }
    $passed++;
    echo "OK  {$label}\n";
}

function same(mixed $expected, mixed $actual, string $label): void
{
    ok($expected === $actual, $label, 'expected=' . var_export($expected, true) . ' actual=' . var_export($actual, true));
}

function runWorker(array $payload, string $tmpDir): array
{
    $file = $tmpDir . '/req_' . bin2hex(random_bytes(6)) . '.json';
    file_put_contents($file, json_encode($payload, JSON_UNESCAPED_UNICODE));
    $proc = proc_open([PHP_BINARY, __FILE__, '--worker', $file], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
    if (!is_resource($proc)) {
        @unlink($file);
        throw new RuntimeException('Cannot spawn worker process.');
    }
    $stdout = (string) stream_get_contents($pipes[1]);
    $stderr = (string) stream_get_contents($pipes[2]);
    fclose($pipes[1]);
    fclose($pipes[2]);
    $exit = proc_close($proc);
    @unlink($file);

    $decoded = json_decode($stdout, true);
    if ($exit !== 0 || !is_array($decoded)) {
        throw new RuntimeException("Worker failed (exit={$exit}): stdout={$stdout} stderr={$stderr}");
    }
    return $decoded;
}

function runParallelWorkers(array $payloadA, array $payloadB, string $tmpDir): array
{
    $fileA = $tmpDir . '/par_a_' . bin2hex(random_bytes(4)) . '.json';
    $fileB = $tmpDir . '/par_b_' . bin2hex(random_bytes(4)) . '.json';
    file_put_contents($fileA, json_encode($payloadA, JSON_UNESCAPED_UNICODE));
    file_put_contents($fileB, json_encode($payloadB, JSON_UNESCAPED_UNICODE));

    $pA = proc_open([PHP_BINARY, __FILE__, '--worker', $fileA], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipesA);
    $pB = proc_open([PHP_BINARY, __FILE__, '--worker', $fileB], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipesB);

    $outA = (string) stream_get_contents($pipesA[1]);
    $errA = (string) stream_get_contents($pipesA[2]);
    $outB = (string) stream_get_contents($pipesB[1]);
    $errB = (string) stream_get_contents($pipesB[2]);
    fclose($pipesA[1]); fclose($pipesA[2]);
    fclose($pipesB[1]); fclose($pipesB[2]);
    $exA = proc_close($pA);
    $exB = proc_close($pB);
    @unlink($fileA); @unlink($fileB);

    $resA = json_decode($outA, true);
    $resB = json_decode($outB, true);
    if ($exA !== 0 || $exB !== 0 || !is_array($resA) || !is_array($resB)) {
        throw new RuntimeException("Parallel worker error: A=({$exA}) {$outA} {$errA} | B=({$exB}) {$outB} {$errB}");
    }
    return [$resA, $resB];
}

function makeFile(string $dir, string $name, string $bytes): string
{
    $path = $dir . '/' . $name;
    file_put_contents($path, $bytes);
    return $path;
}

function listAvatarFiles(): array
{
    $entries = scandir(avatar_storage_dir()) ?: [];
    return array_values(array_diff($entries, ['.', '..', '.gitkeep']));
}

$runId = bin2hex(random_bytes(4));
$emailPrefix = 'regtest_' . $runId . '_';
$tmpDir = rtrim(sys_get_temp_dir(), '/\\') . '/crm_regtest_' . $runId;
mkdir($tmpDir, 0755, true);

$pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', true);
$gifBytes = base64_decode('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', true);
$jpgBytes = base64_decode('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==', true);

$testAvatarDir = $tmpDir . '/avatars';
mkdir($testAvatarDir, 0755, true);
putenv('CRM_AVATAR_STORAGE_DIR=' . $testAvatarDir);
$_ENV['CRM_AVATAR_STORAGE_DIR'] = $testAvatarDir;
assert_isolated_avatar_dir();

$testTempAvatarDir = $tmpDir . '/avatar_tmp';
mkdir($testTempAvatarDir, 0755, true);
putenv('CRM_AVATAR_TEMP_DIR=' . $testTempAvatarDir);
$_ENV['CRM_AVATAR_TEMP_DIR'] = $testTempAvatarDir;
assert_isolated_temp_avatar_dir();

$pdo = db();
$dbName = assert_test_db_marker($pdo, $expectedMarker);
ok($dbName !== '', 'Xác minh marker DB thử trực tiếp từ DB hợp lệ', "db={$dbName}");
$avatarBefore = listAvatarFiles();
$createdAvatars = [];
$mailLogFile = $tmpDir . '/mail.log';
$nowTs = strtotime('2026-12-20 12:00:00');

try {
    // 1. Upload avatar rules
    $pngFile = makeFile($tmpDir, 'ok.png', (string) $pngBytes);
    $gifFile = makeFile($tmpDir, 'ok.gif', (string) $gifBytes);
    $jpgFile = makeFile($tmpDir, 'ok.jpg', (string) $jpgBytes);
    $exact2Mb = makeFile($tmpDir, 'exact2m.png', str_pad((string) $pngBytes, 2097152, "\0"));
    $over2Mb = makeFile($tmpDir, 'over2m.png', str_pad((string) $pngBytes, 2097153, "\0"));
    $fakeJpg = makeFile($tmpDir, 'fake.jpg', '<?php echo 1;');
    $wrongExt = makeFile($tmpDir, 'bad.webp', (string) $pngBytes);

    same('png', validate_avatar_upload(['error' => UPLOAD_ERR_OK, 'tmp_name' => $pngFile, 'name' => 'ok.png'], false)['ext'], 'Avatar PNG hợp lệ');
    same('gif', validate_avatar_upload(['error' => UPLOAD_ERR_OK, 'tmp_name' => $gifFile, 'name' => 'ok.gif'], false)['ext'], 'Avatar GIF hợp lệ');
    same('jpg', validate_avatar_upload(['error' => UPLOAD_ERR_OK, 'tmp_name' => $jpgFile, 'name' => 'ok.jpg'], false)['ext'], 'Avatar JPG hợp lệ');
    same(2097152, validate_avatar_upload(['error' => UPLOAD_ERR_OK, 'tmp_name' => $exact2Mb, 'name' => 'exact2m.png'], false)['size'], 'Avatar đúng 2 MB đạt');

    foreach ([
        ['size+1', ['error' => UPLOAD_ERR_OK, 'tmp_name' => $over2Mb, 'name' => 'over2m.png'], 'Avatar không vượt quá 2MB.'],
        ['ini_size', ['error' => UPLOAD_ERR_INI_SIZE, 'tmp_name' => '', 'name' => 'x.png'], 'Avatar không vượt quá 2MB.'],
        ['fake_mime', ['error' => UPLOAD_ERR_OK, 'tmp_name' => $fakeJpg, 'name' => 'fake.jpg'], 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.'],
        ['wrong_ext', ['error' => UPLOAD_ERR_OK, 'tmp_name' => $wrongExt, 'name' => 'bad.webp'], 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.'],
    ] as [$label, $file, $expectedMsg]) {
        $gotMsg = '';
        try {
            validate_avatar_upload($file, false);
        } catch (ApiException $e) {
            $gotMsg = (string) ($e->errors['avatar'] ?? '');
        }
        same($expectedMsg, $gotMsg, "Avatar lỗi ({$label})");
    }
    same(false, is_safe_avatar_filename('../evil.png'), 'Chặn path traversal tên avatar');

    // 2. Text field boundaries
    $empty = validate_register_text_fields([])['errors'];
    same('Hãy nhập email.', $empty['email'] ?? '', 'Email trống');
    same('Hãy nhập mật khẩu.', $empty['password'] ?? '', 'Mật khẩu trống');
    same('Hãy nhập lại mật khẩu.', $empty['password_confirm'] ?? '', 'Xác nhận mật khẩu trống');
    same('Hãy nhập tên hiển thị.', $empty['name'] ?? '', 'Tên trống');

    $email100 = str_repeat('a', 50) . '@' . str_repeat('b', 45) . '.org';
    $email101 = str_repeat('a', 51) . '@' . str_repeat('b', 45) . '.org';
    same(100, strlen($email100), 'Độ dài mẫu email 100');
    same('', validate_register_text_fields(['email' => $email100, 'password' => 'Pass1234', 'password_confirm' => 'Pass1234', 'name' => str_repeat('ế', 50)])['errors']['email'] ?? '', 'Email 100 và tên 50 ký tự UTF-8 đạt');
    same('Không nhập quá 100 ký tự.', validate_register_text_fields(['email' => $email101])['errors']['email'] ?? '', 'Email 101 ký tự bị chặn');
    same('Email không đúng định dạng.', validate_register_text_fields(['email' => 'not-an-email'])['errors']['email'] ?? '', 'Email sai định dạng');
    same('Không nhập quá 50 ký tự.', validate_register_text_fields(['name' => str_repeat('ế', 51)])['errors']['name'] ?? '', 'Tên 51 ký tự UTF-8 bị chặn');
    same('Mật khẩu từ 8 đến 32 ký tự.', validate_register_text_fields(['password' => 'Abc1234'])['errors']['password'] ?? '', 'Mật khẩu 7 ký tự bị chặn');
    same('', validate_register_text_fields(['password' => 'Abcdef12', 'password_confirm' => 'Abcdef12'])['errors']['password'] ?? '', 'Mật khẩu 8 ký tự đạt');
    same('', validate_register_text_fields(['password' => str_repeat('a', 31) . '1', 'password_confirm' => str_repeat('a', 31) . '1'])['errors']['password'] ?? '', 'Mật khẩu 32 ký tự đạt');
    same('Mật khẩu từ 8 đến 32 ký tự.', validate_register_text_fields(['password' => str_repeat('a', 32) . '1'])['errors']['password'] ?? '', 'Mật khẩu 33 ký tự bị chặn');
    same('Mật khẩu phải có cả chữ và số.', validate_register_text_fields(['password' => 'abcdefgh'])['errors']['password'] ?? '', 'Mật khẩu thiếu số');
    same('Mật khẩu phải có cả chữ và số.', validate_register_text_fields(['password' => '12345678'])['errors']['password'] ?? '', 'Mật khẩu thiếu chữ');
    same('Mật khẩu nhập lại không khớp.', validate_register_text_fields(['password' => 'Pass1234', 'password_confirm' => 'Pass1235'])['errors']['password_confirm'] ?? '', 'Nhập lại mật khẩu lệch');

    // 3. Pending expiration boundary (23h / 24h / 25h)
    same(false, is_pending_registration_expired(date('Y-m-d H:i:s', $nowTs - 82800), $nowTs), '23 giờ chưa hết hạn');
    same(false, is_pending_registration_expired(date('Y-m-d H:i:s', $nowTs - 86400), $nowTs), 'Đúng 24 giờ chưa hết hạn');
    same(true, is_pending_registration_expired(date('Y-m-d H:i:s', $nowTs - 90000), $nowTs), '25 giờ được phép thay');

    // 4. Register without avatar + DB & activation URL check
    $emailOk = $emailPrefix . 'noav@example.test';
    $resOk = runWorker([
        'action' => 'register',
        'now_ts' => $nowTs,
        'mail_log_file' => $mailLogFile,
        'input' => ['email' => $emailOk, 'password' => 'Secret123', 'password_confirm' => 'Secret123', 'name' => 'Người Dùng Thử'],
    ], $tmpDir);
    same(201, $resOk['code'], 'Đăng ký không ảnh trả 201');
    $rowOk = $pdo->prepare('SELECT * FROM users WHERE email = :e');
    $rowOk->execute(['e' => $emailOk]);
    $uOk = $rowOk->fetch();
    ok(is_array($uOk) && (int) $uOk['status'] === 0, 'DB lưu status = 0');
    same('', (string) $uOk['avatar'], 'Không chọn ảnh lưu chuỗi rỗng');
    ok(password_verify('Secret123', (string) $uOk['password']), 'password_verify() khớp');
    ok(preg_match('/^[0-9a-f]{64}$/', (string) $uOk['activation_token']) === 1, 'activation_token đủ 64 hex');
    same(date('Y-m-d H:i:s', $nowTs + 86400), (string) $uOk['token_expired'], 'token_expired = now + 24h');
    ok(str_contains(build_activation_url((string) $uOk['activation_token']), '/user/activate.php?token=' . $uOk['activation_token']), 'URL kích hoạt đúng định dạng No4');

    // 5. Duplicate email matrix (active, locked, 23h, exact 24h, 25h with old avatar)
    $ins = $pdo->prepare('INSERT INTO users (email, password, name, avatar, status, activation_token, token_expired, updated, created) VALUES (:e, :p, :n, :a, :s, :t, :te, :u, :c)');
    $dummyHash = password_hash('OldPass123', PASSWORD_DEFAULT);

    foreach ([
        ['active', 1, 90000, false],
        ['locked', 2, 90000, false],
        ['pend23', 0, 82800, false],
        ['pend24', 0, 86400, false],
        ['pend25', 0, 90000, true],
    ] as [$key, $status, $ageSec, $shouldReplace]) {
        $e = $emailPrefix . $key . '@example.test';
        $oldAv = '';
        if ($key === 'pend25') {
            $oldAv = 'av_old_' . $runId . '.png';
            file_put_contents(avatar_storage_dir() . '/' . $oldAv, (string) $pngBytes);
            $createdAvatars[] = $oldAv;
        }
        $created = date('Y-m-d H:i:s', $nowTs - $ageSec);
        $ins->execute([
            'e' => $e, 'p' => $dummyHash, 'n' => 'Old User', 'a' => $oldAv,
            's' => $status, 't' => bin2hex(random_bytes(32)),
            'te' => date('Y-m-d H:i:s', $nowTs - $ageSec + 86400), 'u' => $created, 'c' => $created,
        ]);

        $res = runWorker([
            'action' => 'register',
            'now_ts' => $nowTs,
            'input' => ['email' => $e, 'password' => 'NewPass123', 'password_confirm' => 'NewPass123', 'name' => 'New User'],
            'avatar_file' => $shouldReplace ? ['error' => UPLOAD_ERR_OK, 'tmp_name' => $pngFile, 'name' => 'new.png'] : null,
        ], $tmpDir);

        if (!$shouldReplace) {
            same(422, $res['code'], "Email trùng ({$key}) bị chặn 422");
            same('Email đã được đăng ký.', $res['errors']['email'] ?? '', "Thông báo trùng ({$key})");
        } else {
            same(201, $res['code'], 'Email chưa kích hoạt 25h được thay thế');
            ok(!file_exists(avatar_storage_dir() . '/' . $oldAv), 'Ảnh cũ của tài khoản 25h đã bị xóa');
            $q = $pdo->prepare('SELECT avatar, password FROM users WHERE email = :e');
            $q->execute(['e' => $e]);
            $replaced = $q->fetch();
            $createdAvatars[] = (string) ($replaced['avatar'] ?? '');
            ok(str_starts_with((string) $replaced['avatar'], 'av_') && file_exists(avatar_storage_dir() . '/' . $replaced['avatar']), 'Ảnh mới lưu bằng uniqid() trong thư mục avatar thử');
            ok(password_verify('NewPass123', (string) $replaced['password']), 'Mật khẩu mới đã cập nhật');
        }
    }

    // 6. Multi-step validate -> draft_avatar_token -> register (strict mode session)
    $sidOutFile = $tmpDir . '/sid.txt';
    $emailDraft = $emailPrefix . 'draft@example.test';
    $valRes = runWorker([
        'action' => 'validate',
        'session_id_out_file' => $sidOutFile,
        'now_ts' => $nowTs,
        'input' => ['email' => $emailDraft, 'password' => 'Draft1234', 'password_confirm' => 'Draft1234', 'name' => 'Draft User'],
        'avatar_file' => ['error' => UPLOAD_ERR_OK, 'tmp_name' => $gifFile, 'name' => 'draft.gif'],
    ], $tmpDir);
    same(200, $valRes['code'], 'Bước validate tạo ảnh tạm thành công');
    $realSid = is_file($sidOutFile) ? trim((string) file_get_contents($sidOutFile)) : '';
    $draftToken = (string) ($valRes['data']['avatar_draft_token'] ?? '');
    ok($realSid !== '' && $draftToken !== '', 'Lưu session và avatar_draft_token');
    $regDraft = runWorker([
        'action' => 'register',
        'session_id' => $realSid,
        'now_ts' => $nowTs,
        'input' => ['email' => $emailDraft, 'password' => 'Draft1234', 'password_confirm' => 'Draft1234', 'name' => 'Draft User', 'draft_avatar_token' => $draftToken],
    ], $tmpDir);
    same(201, $regDraft['code'], 'Bước register dùng lại ảnh tạm thành công');
    $qd = $pdo->prepare('SELECT avatar FROM users WHERE email = :e');
    $qd->execute(['e' => $emailDraft]);
    $draftAv = (string) $qd->fetchColumn();
    $createdAvatars[] = $draftAv;
    ok(str_ends_with($draftAv, '.gif') && file_exists(avatar_storage_dir() . '/' . $draftAv), 'Ảnh tạm đã chuyển vào thư mục avatar thử');

    // 7. Mail failure rollback (return false + throw) then retry succeeds
    $emailMailFail = $emailPrefix . 'mailfail@example.test';
    $avatarsBeforeFail = listAvatarFiles();
    foreach (['fail', 'throw'] as $mode) {
        $resFail = runWorker([
            'action' => 'register',
            'mail_mode' => $mode,
            'now_ts' => $nowTs,
            'input' => ['email' => $emailMailFail, 'password' => 'MailFail1', 'password_confirm' => 'MailFail1', 'name' => 'Fail User'],
            'avatar_file' => ['error' => UPLOAD_ERR_OK, 'tmp_name' => $pngFile, 'name' => 'fail.png'],
        ], $tmpDir);
        same(502, $resFail['code'], "Gửi mail lỗi ({$mode}) trả 502");
        same('Không gửi được email kích hoạt, vui lòng thử lại sau.', $resFail['message'], "Thông báo mail lỗi ({$mode})");
        $cnt = $pdo->prepare('SELECT COUNT(*) FROM users WHERE email = :e');
        $cnt->execute(['e' => $emailMailFail]);
        same(0, (int) $cnt->fetchColumn(), "DB sạch sau mail lỗi ({$mode})");
        same($avatarsBeforeFail, listAvatarFiles(), "Thư mục ảnh sạch sau mail lỗi ({$mode})");
    }
    $resRetry = runWorker([
        'action' => 'register',
        'mail_mode' => 'ok',
        'now_ts' => $nowTs,
        'input' => ['email' => $emailMailFail, 'password' => 'MailFail1', 'password_confirm' => 'MailFail1', 'name' => 'Fail User'],
        'avatar_file' => ['error' => UPLOAD_ERR_OK, 'tmp_name' => $pngFile, 'name' => 'retry.png'],
    ], $tmpDir);
    same(201, $resRetry['code'], 'Thử lại sau khi mail lỗi thành công');
    $qr = $pdo->prepare('SELECT avatar FROM users WHERE email = :e');
    $qr->execute(['e' => $emailMailFail]);
    $createdAvatars[] = (string) $qr->fetchColumn();

    // 8. Concurrent duplicate registration
    $emailRace = $emailPrefix . 'race@example.test';
    [$rA, $rB] = runParallelWorkers([
        'action' => 'register',
        'now_ts' => $nowTs,
        'input' => ['email' => $emailRace, 'password' => 'RacePass1', 'password_confirm' => 'RacePass1', 'name' => 'Race A'],
        'avatar_file' => ['error' => UPLOAD_ERR_OK, 'tmp_name' => $pngFile, 'name' => 'raceA.png'],
    ], [
        'action' => 'register',
        'now_ts' => $nowTs,
        'input' => ['email' => $emailRace, 'password' => 'RacePass1', 'password_confirm' => 'RacePass1', 'name' => 'Race B'],
        'avatar_file' => ['error' => UPLOAD_ERR_OK, 'tmp_name' => $gifFile, 'name' => 'raceB.gif'],
    ], $tmpDir);
    $codes = [$rA['code'], $rB['code']];
    sort($codes);
    ok($codes[0] === 201 && in_array($codes[1], [422, 503], true), '2 request đồng thời: đúng 1 thành công, 1 bị chặn', json_encode($codes));
    $qRace = $pdo->prepare('SELECT avatar FROM users WHERE email = :e');
    $qRace->execute(['e' => $emailRace]);
    $raceRows = $qRace->fetchAll();
    same(1, count($raceRows), '2 request đồng thời chỉ tạo 1 bản ghi DB');
    $winAv = (string) $raceRows[0]['avatar'];
    $createdAvatars[] = $winAv;
    ok(file_exists(avatar_storage_dir() . '/' . $winAv), 'Ảnh của request thắng vẫn nguyên vẹn');

    // 9. Lock timeout returns retryable 503 without blaming email field
    $busyModel = new class($pdo) extends UserRegisterModel {
        public function acquireEmailLock(string $email, int $timeoutSeconds = 5): bool
        {
            return false;
        }
    };
    $busyController = new RegisterController($busyModel, static fn(): bool => true, static fn(): int => $nowTs);
    $busyCaught = null;
    try {
        $busyController->registerStep([
            'email' => $emailPrefix . 'busy@example.test',
            'password' => 'BusyPass1',
            'password_confirm' => 'BusyPass1',
            'name' => 'Busy User',
        ], null, false);
    } catch (ApiException $e) {
        $busyCaught = $e;
    }
    ok($busyCaught instanceof ApiException, 'Chờ khóa email quá hạn ném ApiException');
    same(503, $busyCaught->status, 'Chờ khóa email quá hạn trả 503');
    same([], $busyCaught->errors, 'Chờ khóa email quá hạn không gắn lỗi trùng vào ô email');
    same('Yêu cầu đăng ký cho email này đang được xử lý, vui lòng thử lại sau ít phút.', $busyCaught->getMessage(), 'Thông báo thử lại khi khóa bận');

    // 10. Hủy muộn token A không được xóa nháp B; đối chiếu file ảnh B thực sự được lưu
    $sidLateFile = $tmpDir . '/sid_late.txt';
    $emailLate = $emailPrefix . 'latecancel@example.test';
    $valA = runWorker([
        'action' => 'validate',
        'session_id_out_file' => $sidLateFile,
        'now_ts' => $nowTs,
        'input' => ['email' => $emailLate, 'password' => 'LatePass1', 'password_confirm' => 'LatePass1', 'name' => 'Late User'],
        'avatar_file' => ['error' => UPLOAD_ERR_OK, 'tmp_name' => $pngFile, 'name' => 'imgA.png'],
    ], $tmpDir);
    same(200, $valA['code'], 'Validate ảnh A thành công');
    $lateSid = is_file($sidLateFile) ? trim((string) file_get_contents($sidLateFile)) : '';
    $tokenA = (string) ($valA['data']['avatar_draft_token'] ?? '');
    ok($lateSid !== '' && $tokenA !== '', 'Nhận được session và token A');

    $valB = runWorker([
        'action' => 'validate',
        'session_id' => $lateSid,
        'now_ts' => $nowTs,
        'input' => ['email' => $emailLate, 'password' => 'LatePass1', 'password_confirm' => 'LatePass1', 'name' => 'Late User'],
        'avatar_file' => ['error' => UPLOAD_ERR_OK, 'tmp_name' => $gifFile, 'name' => 'imgB.gif'],
    ], $tmpDir);
    same(200, $valB['code'], 'Validate ảnh B thay thế nháp A thành công');
    $tokenB = (string) ($valB['data']['avatar_draft_token'] ?? '');
    ok($tokenB !== '' && $tokenB !== $tokenA, 'Nhận được token B khác token A');
    $tmpFilesAfterB = array_values(array_diff(scandir($testTempAvatarDir) ?: [], ['.', '..']));
    same(1, count($tmpFilesAfterB), 'Chỉ còn đúng 1 ảnh tạm B trong thư mục tạm cách ly');

    $cancelStale = runWorker([
        'action' => 'cancel',
        'session_id' => $lateSid,
        'now_ts' => $nowTs,
        'input' => ['draft_avatar_token' => $tokenA],
    ], $tmpDir);
    same(200, $cancelStale['code'], 'Hủy muộn token A trả 200');
    same(false, $cancelStale['data']['cancelled'] ?? null, 'Hủy muộn token A không xóa nháp B');

    $cancelEmpty = runWorker([
        'action' => 'cancel',
        'session_id' => $lateSid,
        'now_ts' => $nowTs,
        'input' => [],
    ], $tmpDir);
    same(200, $cancelEmpty['code'], 'Hủy thiếu token trả 200');
    same(false, $cancelEmpty['data']['cancelled'] ?? null, 'Hủy thiếu token không xóa nháp B');
    $tmpFilesAfterCancelA = array_values(array_diff(scandir($testTempAvatarDir) ?: [], ['.', '..']));
    same($tmpFilesAfterB, $tmpFilesAfterCancelA, 'File tạm B vẫn còn nguyên sau khi hủy muộn A');

    $regB = runWorker([
        'action' => 'register',
        'session_id' => $lateSid,
        'now_ts' => $nowTs,
        'input' => ['email' => $emailLate, 'password' => 'LatePass1', 'password_confirm' => 'LatePass1', 'name' => 'Late User', 'draft_avatar_token' => $tokenB],
    ], $tmpDir);
    same(201, $regB['code'], 'Đăng ký dùng token B thành công sau khi hủy muộn A');
    $ql = $pdo->prepare('SELECT avatar FROM users WHERE email = :e');
    $ql->execute(['e' => $emailLate]);
    $savedLateAv = (string) $ql->fetchColumn();
    $createdAvatars[] = $savedLateAv;
    $savedLatePath = avatar_storage_dir() . '/' . $savedLateAv;
    ok(str_ends_with($savedLateAv, '.gif') && is_file($savedLatePath), 'Ảnh đã lưu có đúng đuôi .gif của ảnh B');
    same((string) $gifBytes, (string) file_get_contents($savedLatePath), 'Nội dung file đã lưu khớp tuyệt đối với ảnh B');

    // Hủy đúng token hiện tại phải xóa được file tạm
    $valC = runWorker([
        'action' => 'validate',
        'session_id' => $lateSid,
        'now_ts' => $nowTs,
        'input' => ['email' => $emailPrefix . 'cancelok@example.test', 'password' => 'LatePass1', 'password_confirm' => 'LatePass1', 'name' => 'Cancel C'],
        'avatar_file' => ['error' => UPLOAD_ERR_OK, 'tmp_name' => $jpgFile, 'name' => 'imgC.jpg'],
    ], $tmpDir);
    same(200, $valC['code'], 'Validate ảnh C thành công');
    $tokenC = (string) ($valC['data']['avatar_draft_token'] ?? '');
    $cancelMatch = runWorker([
        'action' => 'cancel',
        'session_id' => $lateSid,
        'now_ts' => $nowTs,
        'input' => ['draft_avatar_token' => $tokenC],
    ], $tmpDir);
    same(200, $cancelMatch['code'], 'Hủy đúng token C trả 200');
    same(true, $cancelMatch['data']['cancelled'] ?? null, 'Hủy đúng token C xóa được nháp C');
    same([], array_values(array_diff(scandir($testTempAvatarDir) ?: [], ['.', '..'])), 'Thư mục tạm cách ly sạch sau khi hủy đúng token C');

    // 11. Validate lỗi 422 (tên trắng) kèm PNG hợp lệ không được tạo ảnh tạm
    $tmpBeforeInvalid = array_values(array_diff(scandir($testTempAvatarDir) ?: [], ['.', '..']));
    $resInvalidWithPng = runWorker([
        'action' => 'validate',
        'session_id' => $lateSid,
        'now_ts' => $nowTs,
        'input' => [
            'email' => $emailPrefix . 'badname@example.test',
            'password' => 'Valid1234',
            'password_confirm' => 'Valid1234',
            'name' => '   ',
        ],
        'avatar_file' => ['error' => UPLOAD_ERR_OK, 'tmp_name' => $pngFile, 'name' => 'leak.png'],
    ], $tmpDir);
    same(422, $resInvalidWithPng['code'], 'Validate PNG hợp lệ kèm tên trắng trả 422');
    same('Hãy nhập tên hiển thị.', $resInvalidWithPng['errors']['name'] ?? '', 'Trả đúng lỗi tên trống');
    same('', $resInvalidWithPng['errors']['avatar'] ?? '', 'Không báo lỗi sai vào ảnh PNG hợp lệ');
    same(null, $resInvalidWithPng['data'], 'Phản hồi 422 không trả dữ liệu nháp');
    $tmpAfterInvalid = array_values(array_diff(scandir($testTempAvatarDir) ?: [], ['.', '..']));
    same($tmpBeforeInvalid, $tmpAfterInvalid, 'Thư mục ảnh tạm không phát sinh tệp mới khi validate trả 422');

    echo "\nALL PASSED: {$passed} assertions on DB {$dbName}\n";
} finally {
    $qCleanup = $pdo->prepare('SELECT avatar FROM users WHERE email LIKE :prefix');
    $qCleanup->execute(['prefix' => $emailPrefix . '%']);
    foreach ($qCleanup->fetchAll(PDO::FETCH_COLUMN) as $rowAv) {
        if (is_string($rowAv) && $rowAv !== '') {
            $createdAvatars[] = $rowAv;
        }
    }
    $del = $pdo->prepare('DELETE FROM users WHERE email LIKE :prefix');
    $del->execute(['prefix' => $emailPrefix . '%']);
    foreach (array_values(array_unique($createdAvatars)) as $av) {
        if ($av !== '') {
            delete_avatar_file($av);
        }
    }
    // Chỉ xóa thư mục tạm và thư mục avatar của riêng lượt chạy này.
    if (is_dir($testTempAvatarDir)) {
        foreach (glob($testTempAvatarDir . '/*') ?: [] as $tf) {
            @unlink($tf);
        }
        @rmdir($testTempAvatarDir);
    }
    if (is_dir($testAvatarDir)) {
        @rmdir($testAvatarDir);
    }
    foreach (glob($tmpDir . '/*') ?: [] as $f) {
        @unlink($f);
    }
    @rmdir($tmpDir);
}
