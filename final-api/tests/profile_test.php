<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    exit(1);
}
if (getenv('CRM_RUN_DB_TESTS') !== '1') {
    fwrite(STDERR, "Bỏ qua an toàn: cần CRM_RUN_DB_TESTS=1 và DB thử có marker.\n");
    exit(2);
}
$marker = trim((string) getenv('CRM_TEST_DB_MARKER'));
$dbName = trim((string) getenv('CRM_TEST_DB_NAME'));
$expectedDataDir = trim((string) getenv('CRM_TEST_DB_DATADIR'));
if ($marker === '' || $dbName === '' || strtolower($dbName) === 'final_course' || $expectedDataDir === '') {
    fwrite(STDERR, "Bỏ qua an toàn: thiếu cấu hình DB thử riêng/marker/datadir hoặc DB không an toàn.\n");
    exit(2);
}

require_once __DIR__ . '/../app/common/api.php';
require_once __DIR__ . '/../app/common/upload.php';
require_once __DIR__ . '/../app/model/profile.php';
require_once __DIR__ . '/../app/controller/profile.php';
require_once __DIR__ . '/../app/controller/profile-password.php';

function profile_test_assert(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

$host = trim((string) (getenv('CRM_TEST_DB_HOST') ?: '127.0.0.1'));
$port = (int) (getenv('CRM_TEST_DB_PORT') ?: 3306);
$user = trim((string) (getenv('CRM_TEST_DB_USER') ?: 'root'));
$pass = (string) (getenv('CRM_TEST_DB_PASS') ?: '');
$pdo = new PDO(sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $dbName), $user, $pass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
]);
$actualName = (string) $pdo->query('SELECT DATABASE()')->fetchColumn();
$actualDataDir = (string) $pdo->query('SELECT @@datadir')->fetchColumn();
$markerStmt = $pdo->query('SELECT marker FROM crm_test_marker WHERE id = 1 LIMIT 1');
$actualMarker = $markerStmt->fetchColumn();
profile_test_assert($actualName === $dbName && strtolower($actualName) !== 'final_course', 'Từ chối DB không đúng tên.');
profile_test_assert(realpath($actualDataDir) !== false && realpath($actualDataDir) === realpath($expectedDataDir), 'Từ chối @@datadir không khớp.');
profile_test_assert(is_string($actualMarker) && hash_equals($marker, trim($actualMarker)), 'Từ chối DB thiếu marker hoặc marker sai.');

profile_test_assert((int) $pdo->query('SELECT @@foreign_key_checks')->fetchColumn() === 1, 'Phải bật FK.');

function profile_expect_error(callable $action, int $status, array $errors): void
{
    try {
        $action();
    } catch (ApiException $error) {
        profile_test_assert($error->status === $status && $error->errors === $errors, 'Sai mã hoặc lỗi theo trường.');
        return;
    }
    throw new RuntimeException('Thiếu lỗi mong đợi.');
}

$requiredName = ['name' => 'Hãy nhập tên hiển thị.'];
foreach ([null, [], " \t\n", "\u{00A0}", "\u{FEFF}", " \u{200B}\u{FEFF} ", "\0", "\xff"] as $name) {
    profile_expect_error(fn() => validate_profile_name($name), 422, $requiredName);
}
// F17. No3 keeps non-breaking spaces at the edges. Only an actual rename normalizes them.
$legacy = "\u{00A0}An\u{00A0}";
foreach ([$legacy, 'Previously shown'] as $before) {
    $input = ['name' => $before, 'original_name' => $before];
    profile_test_assert(resolve_profile_update($input, validate_profile_name($before), ['name' => $legacy], true)
        === $legacy, 'Thay ảnh không được sửa tên trong dòng đã khóa.');
}
profile_test_assert(resolve_profile_update(['name' => '  Lan  ', 'original_name' => $legacy],
    validate_profile_name('  Lan  '), ['name' => $legacy], true) === 'Lan', 'Tên mới phải được chuẩn hóa.');
profile_expect_error(fn() => resolve_profile_update(['name' => 'An', 'original_name' => 'An'],
    'An', ['name' => "\u{FEFF}"], true), 422, $requiredName);
// F21. The wire representation can be 51 characters for a valid 50-character name.
$storedName = str_repeat('Đ', 45) . "\nMinh";
$wireName = str_replace("\n", "\r\n", $storedName);
$wireInput = ['name' => $wireName, 'original_name' => $wireName, 'original_name_json' => json_encode($storedName)];
$restored = restore_profile_name($wireInput);
profile_test_assert(validate_profile_name($restored['name']) === $storedName && $restored['original_name'] === $storedName,
    'Khôi phục LF trước khi kiểm 50 ký tự.');
$renamed = restore_profile_name(['name' => 'Tên mới'] + $wireInput);
profile_test_assert($renamed['name'] === 'Tên mới' && $renamed['original_name'] === $storedName, 'Giữ tên đã sửa.');
foreach (['bad JSON', [], json_encode('Khác')] as $invalid) {
    profile_expect_error(fn() => restore_profile_name(['original_name_json' => $invalid] + $wireInput),
        409, ['reason' => 'profile_conflict']);
}
$name = str_repeat('Đ', 50);
profile_test_assert(validate_profile_name(" $name ") === $name, 'Tên tiếng Việt 50 ký tự.');
profile_expect_error(fn() => validate_profile_name($name . 'ệ'), 422, ['name' => 'Không nhập quá 50 ký tự.']);
profile_expect_error(fn() => profile_upload_has_file(['error' => [0], 'tmp_name' => ['bad'], 'name' => ['bad.png']]),
    422, ['avatar' => 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.']);
profile_expect_error(fn() => validate_avatar_upload(['error' => UPLOAD_ERR_PARTIAL]),
    422, ['avatar' => 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.']);
profile_expect_error(fn() => validate_avatar_upload(['error' => UPLOAD_ERR_INI_SIZE]),
    422, ['avatar' => 'Avatar không vượt quá 2MB.']);
$_SESSION = ['session_marker' => 'test-marker'];
profile_expect_error(fn() => require_profile_session_marker(['session_marker' => 'other']),
    409, ['reason' => 'session_changed']);
$oldReceipt = ['id' => 'legacy', 'failed' => true, 'queued' => null];
profile_test_assert(profile_save_status(['name' => 'An', 'avatar_url' => null], 'legacy', $oldReceipt)
    === ['save_confirmed' => false, 'avatar_cleanup_failed' => true], 'Không xác nhận nhầm lần lưu thiếu dữ liệu cũ.');
$_SESSION['profile_save'] = $oldReceipt;
$receipt = ['id' => '01', 'name' => 'An', 'avatar_url' => null, 'failed' => true, 'queued' => null];
remember_profile_save($receipt, 100);
remember_profile_save(['id' => '1', 'failed' => false] + $receipt, 101);
profile_test_assert(find_profile_save('legacy', 101)['failed'], 'Giữ cảnh báo của phiên cũ.');
profile_test_assert(find_profile_save('01', 101)['failed'] && !find_profile_save('1', 101)['failed'],
    'Hai mã ở hai tab không dùng chung cảnh báo.');
profile_test_assert(find_profile_save(['01'], 101) === null && find_profile_save('unknown', 101) === null,
    'Mã không hợp lệ hoặc không tồn tại.');
profile_test_assert(find_profile_save('01', 100 + PROFILE_SAVE_TTL) === null
    && find_profile_save('1', 100 + PROFILE_SAVE_TTL) !== null, 'Hết hạn riêng từng lần lưu.');
for ($i = 0; $i <= PROFILE_SAVE_LIMIT; ++$i) {
    remember_profile_save(['id' => "save-$i"] + $receipt, 2000);
}
profile_test_assert(find_profile_save('save-0', 2000) === null && find_profile_save('save-1', 2000) !== null,
    'Chỉ giữ các lần lưu gần nhất.');
echo "OK Name, upload errors and session marker\n";

$secret = ' A1' . bin2hex(random_bytes(5)) . ' ';
$hash = password_hash($secret, PASSWORD_DEFAULT);
$required = [
    'current_password' => 'Hãy nhập mật khẩu hiện tại.',
    'new_password' => 'Hãy nhập mật khẩu mới.',
    'password_confirm' => 'Hãy nhập lại mật khẩu mới.',
];
foreach ([[], array_fill_keys(array_keys($required), ''), array_fill_keys(array_keys($required), [])] as $input) {
    profile_expect_error(fn() => validate_profile_password($input, $hash), 422, $required);
}
$checkPassword = static fn($now, $next, $again) => validate_profile_password([
    'current_password' => $now, 'new_password' => $next, 'password_confirm' => $again,
], $hash);
profile_expect_error(fn() => $checkPassword($secret, $secret, $secret),
    422, ['new_password' => 'Mật khẩu mới phải khác mật khẩu hiện tại.']);
profile_expect_error(fn() => $checkPassword(trim($secret), 'Valid123', 'Valid123'),
    422, ['current_password' => 'Mật khẩu hiện tại không đúng.']);
profile_expect_error(fn() => $checkPassword($secret, 'Valid123', 'Valid124'),
    422, ['password_confirm' => 'Mật khẩu nhập lại không khớp.']);
foreach ([7, 8, 32, 33] as $length) {
    $next = 'A1' . str_repeat('ệ', $length - 2);
    if ($length === 7 || $length === 33) {
        profile_expect_error(fn() => $checkPassword($secret, $next, $next),
            422, ['new_password' => 'Mật khẩu từ 8 đến 32 ký tự.']);
    } else {
        profile_test_assert($checkPassword($secret, $next, $next) === $next, 'Sai độ dài mật khẩu Unicode.');
    }
}
foreach (['12345678', 'abcdefgh'] as $next) {
    profile_expect_error(fn() => $checkPassword($secret, $next, $next),
        422, ['new_password' => 'Mật khẩu phải có cả chữ và số.']);
}
$unicode = str_repeat('Đ', 7) . '1';
profile_test_assert($checkPassword($secret, $unicode, $unicode) === $unicode, 'Mật khẩu có chữ tiếng Việt và số.');
echo "OK Password validation\n";

// Use a new fixture, never rewrite a pre-existing account. HTTP rollback and file
// cleanup are tested through the actual upload endpoint in tests/no46.cjs.
$model = new ProfileModel($pdo);
$model->beginTransaction();
try {
    $email = 'no46-' . bin2hex(random_bytes(8)) . '@example.test';
    $stmt = $pdo->prepare("INSERT INTO users (email, name, password, status, avatar) VALUES (?, 'An', ?, 1, '')");
    $stmt->execute([$email, $hash]);
    $id = (int) $pdo->lastInsertId();
    profile_test_assert($model->lockActiveUser($id, 0) !== null, 'Không khóa được User hoạt động.');
    $model->updateProfile($id, 'An', '');
    $version = $model->updatePassword($id, password_hash('Valid123', PASSWORD_DEFAULT));
    profile_test_assert($version === 1 && $model->lockActiveUser($id, 0) === null, 'Phiên cũ còn ghi được.');
    $stmt = $pdo->prepare('UPDATE users SET status = 2 WHERE id = ?');
    $stmt->execute([$id]);
    profile_test_assert($model->lockActiveUser($id, $version) === null, 'User khóa còn ghi được.');
    $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);
    profile_test_assert($model->lockActiveUser($id, $version) === null, 'User đã xóa còn ghi được.');
} finally {
    $model->rollBack();
}
$stmt = $pdo->prepare('SELECT COUNT(*) FROM users WHERE email = ?');
$stmt->execute([$email]);
profile_test_assert((int) $stmt->fetchColumn() === 0, 'Chưa dọn dữ liệu thử.');
echo "OK Locked row, no-op save, session version and cleanup\n";

// Never reuse the caller's storage or scan its pending queue. Only unlink known
// fixtures under a fresh directory owned by this CLI process, even on failure.
$root = rtrim(sys_get_temp_dir(), '/\\') . '/no46-' . bin2hex(random_bytes(12));
profile_test_assert(mkdir($root, 0700), 'Không tạo được thư mục thử riêng.');
$storage = $root . '/avatars';
$temp = $root . '/incoming';
$filename = 'av_' . bin2hex(random_bytes(16)) . '.png';
$path = $storage . '/' . $filename;
$queue = $temp . '/cleanup-' . hash('sha256', $storage);
$markerPath = $queue . '/' . $filename . '.pending';
$oldMarker = $queue . '/av_old.png.pending';
try {
    profile_test_assert(mkdir($storage, 0700) && mkdir($temp, 0700), 'Thiếu thư mục thử.');
    profile_test_assert(putenv('CRM_AVATAR_STORAGE_DIR=' . $storage) && putenv('CRM_AVATAR_TEMP_DIR=' . $temp)
        && avatar_storage_dir() === $storage && profile_cleanup_dir() === $queue, 'Sai thư mục thử.');
    $failing = new class($pdo) extends ProfileModel {
        public function isAvatarReferenced(string $avatar): bool
        {
            throw new PDOException('temporary failure');
        }
    };
    profile_test_assert(file_put_contents($path, 'fixture', LOCK_EX) !== false, 'Thiếu tệp thử.');
    profile_test_assert(cleanup_profile_avatar($failing, $filename) === ProfileAvatarCleanup::Queued
        && is_file($markerPath) && is_file($path), 'Phải hoãn xóa khi truy vấn lỗi.');
    $model->beginTransaction();
    $pdo->prepare("INSERT INTO users (email, name, password, status, avatar) VALUES (?, 'An', ?, 1, ?)")
        ->execute([$email, $hash, $filename]);
    retry_profile_avatar_cleanup($model);
    profile_test_assert(is_file($path) && !file_exists($markerPath), 'Đã xóa ảnh được dùng lại.');
    $model->rollBack();
    profile_test_assert(cleanup_profile_avatar($failing, $filename) === ProfileAvatarCleanup::Queued, 'Không lên lịch dọn ảnh.');
    retry_profile_avatar_cleanup($model);
    profile_test_assert(!file_exists($path) && !file_exists($markerPath), 'Chưa dọn sau khi truy vấn hoạt động.');
    echo "OK Deferred cleanup, transient read failure and reference recheck\n";

    // The upload was moved, then UPDATE and rollback both failed. The connection
    // must not be trusted to decide whether the new file is safe to delete.
    $broken = new class($pdo) extends ProfileModel {
        public int $rollbacks = 0;
        public int $reads = 0;

        public function rollBack(): void
        {
            ++$this->rollbacks;
            throw new PDOException('rollback failed');
        }

        public function isAvatarReferenced(string $avatar): bool
        {
            ++$this->reads;
            return false;
        }
    };
    $writeError = new PDOException('update failed');
    foreach ([false, true] as $referenced) {
        profile_test_assert(touch($path), 'Thiếu ảnh mới sau lỗi ghi.');
        try {
            abort_profile_update($broken, $filename, $writeError);
        } catch (Throwable $caught) {
            profile_test_assert($caught === $writeError, 'Rollback đã che lỗi ghi ban đầu.');
        }
        profile_test_assert($broken->reads === 0 && is_file($path) && is_file($markerPath),
            'Phải giữ ảnh và lên lịch kiểm tra lại sau lỗi kép.');
        $model->beginTransaction();
        if ($referenced) {
            $pdo->prepare("INSERT INTO users (email, name, password, status, avatar) VALUES (?, 'An', ?, 1, ?)")
                ->execute([$email, $hash, $filename]);
        }
        retry_profile_avatar_cleanup($model);
        profile_test_assert(is_file($path) === $referenced && !file_exists($markerPath),
            'Phải đối chiếu DB trước khi dọn ảnh sau lỗi kép.');
        $model->rollBack();
    }
    profile_test_assert($broken->rollbacks === 2, 'Thiếu lần thử rollback.');
    echo "OK F27 preserves original error and retries both avatar outcomes after rollback failure\n";

    // A regular file occupying the queue path makes mkdir fail on all platforms.
    profile_test_assert(rmdir($queue) && touch($queue) && touch($path), 'Không tạo được lỗi thư mục.');
    try {
        abort_profile_update($broken, $filename, $writeError);
    } catch (Throwable $caught) {
        profile_test_assert($caught === $writeError && is_file($path) && !file_exists($markerPath)
            && $broken->rollbacks === 3 && $broken->reads === 0, 'Lỗi tạo dấu đã làm mất ảnh hoặc che lỗi ghi.');
    }
    profile_test_assert(cleanup_profile_avatar($failing, $filename) === ProfileAvatarCleanup::Failed
        && !file_exists($markerPath) && is_file($path), 'Báo nhầm đã lên lịch.');
    profile_test_assert(unlink($queue) && cleanup_profile_avatar($model, $filename) === ProfileAvatarCleanup::Done
        && !file_exists($path), 'Không dọn được tệp sau khôi phục.');
    echo "OK Unable to queue is distinct from pending and done\n";

    // A lost COMMIT acknowledgement may be followed by a failing rollback.
    // Keep the original exception and never query that connection for ownership.
    $commitError = new PDOException('commit unknown');
    foreach ([
        ['', 'av_old.png', []],                         // name only
        [$filename, '', [$markerPath]],               // first avatar
        [$filename, 'av_old.png', [$markerPath, $oldMarker]],
    ] as [$new, $old, $expected]) {
        try {
            abort_profile_update($broken, $new, $commitError, $old);
        } catch (Throwable $caught) {
            profile_test_assert($caught === $commitError && $broken->reads === 0, 'Mất lỗi COMMIT hoặc đọc lại kết nối lỗi.');
        }
        $markers = array_map('basename', glob($queue . '/*.pending'));
        $expected = array_map('basename', $expected);
        sort($markers);
        sort($expected);
        profile_test_assert($markers === $expected, 'Sai danh sách ảnh cần đối chiếu sau COMMIT.');
        retry_profile_avatar_cleanup($model);
        profile_test_assert(glob($queue . '/*.pending') === [], 'Chưa gỡ dấu khi tệp đã biến mất.');
    }
    echo "OK F29 unknown commit with rollback failure, name only, first avatar and replacement\n";
} finally {
    $model->rollBack();
    foreach ([$markerPath, $oldMarker, $path, $queue] as $fixture) {
        if (is_file($fixture)) {
            unlink($fixture);
        }
    }
    foreach ([$queue, $temp, $storage, $root] as $dir) {
        if (is_dir($dir)) {
            rmdir($dir);
        }
    }
}
