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

$tempRoot = rtrim(sys_get_temp_dir(), '/\\') . '/crm_profile_test_' . bin2hex(random_bytes(6));
$avatarDir = $tempRoot . '/avatar';
mkdir($avatarDir, 0755, true);
mkdir($tempRoot . '/incoming', 0755, true);
putenv('CRM_AVATAR_STORAGE_DIR=' . $avatarDir);
putenv('CRM_AVATAR_TEMP_DIR=' . $tempRoot . '/incoming');
$_ENV['CRM_AVATAR_STORAGE_DIR'] = $avatarDir;
$_ENV['CRM_AVATAR_TEMP_DIR'] = $tempRoot . '/incoming';
$realAvatarDir = realpath($avatarDir);
$realProductionDir = realpath(dirname(__DIR__) . '/web/avatar');
profile_test_assert($realAvatarDir !== false && $realProductionDir !== false && $realAvatarDir !== $realProductionDir, 'Thư mục avatar test không được là thư mục thật.');

$model = new ProfileModel($pdo);
$user = null;
try {
    $user = $pdo->query('SELECT id, avatar, session_version FROM users WHERE status = 1 ORDER BY id LIMIT 1')->fetch();
    profile_test_assert(is_array($user), 'DB thử cần ít nhất một user đang hoạt động.');
    $userId = (int) $user['id'];

    $safeFields = profile_allowed_input([
        'name' => '  An  ', 'remove_avatar' => true, 'email' => 'ignored@example.test',
        'id' => 999, 'user_id' => 999, 'role' => 'admin', 'status' => 2,
    ]);
    profile_test_assert($safeFields === ['name' => 'An', 'remove_avatar' => true], 'Field nhạy cảm phải bị bỏ qua.');
    try {
        profile_upload_has_file(['error' => [0], 'tmp_name' => ['bad'], 'name' => ['bad.png']]);
        profile_test_assert(false, 'Avatar dạng mảng phải bị từ chối.');
    } catch (ApiException $error) {
        profile_test_assert($error->status === 422, 'Avatar dạng mảng phải trả HTTP 422.');
    }

    $_SESSION = ['session_marker' => 'profile-test-marker'];
    try {
        require_profile_session_marker(['session_marker' => 'stale-marker']);
        profile_test_assert(false, 'Marker sai phải bị từ chối.');
    } catch (ApiException $error) {
        profile_test_assert($error->status === 409 && ($error->errors['reason'] ?? '') === 'session_changed', 'Marker sai phải trả 409 session_changed.');
    }

    $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/S2cAAAAASUVORK5CYII=', true);
    profile_test_assert(is_string($png) && file_put_contents($tempRoot . '/incoming/input.png', $png) !== false, 'Không tạo được ảnh thử trong temp.');
    $validated = validate_avatar_upload([
        'error' => UPLOAD_ERR_OK, 'tmp_name' => $tempRoot . '/incoming/input.png', 'name' => 'input.png',
    ], false);
    $stored = commit_avatar_from_validated($validated, false);
    profile_test_assert(is_file($avatarDir . '/' . $stored), 'Không ghi được ảnh vào CRM_AVATAR_STORAGE_DIR temp.');
    profile_test_assert(delete_avatar_file($stored) && !file_exists($avatarDir . '/' . $stored), 'Không xóa được ảnh thử.');

    $rollbackAvatar = commit_avatar_from_validated($validated, false);
    $pdo->exec("SET SESSION sql_mode = CONCAT_WS(',', NULLIF(@@sql_mode, ''), 'STRICT_ALL_TABLES')");
    $avatarColumnQuery = $pdo->query("SELECT CHARACTER_MAXIMUM_LENGTH FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'avatar'");
    $avatarColumnLimit = (int) $avatarColumnQuery->fetchColumn();
    profile_test_assert($avatarColumnLimit > 0, 'Không đọc được giới hạn cột users.avatar.');
    $tooLongAvatar = str_repeat('x', max(300, $avatarColumnLimit + 1));
    $model->beginTransaction();
    try {
        $model->updateProfile($userId, 'Profile test', $tooLongAvatar);
        profile_test_assert(false, 'DB phải từ chối avatar vượt giới hạn cột.');
    } catch (PDOException $error) {
        $model->rollBack();
        delete_avatar_file($rollbackAvatar);
        profile_test_assert(!file_exists($avatarDir . '/' . $rollbackAvatar), 'DB rollback phải xóa ảnh mới đã ghi.');
    }
    profile_test_assert(!$model->isAvatarReferencedByAnotherUser('', $userId), 'Ảnh mặc định rỗng không được xem là ảnh chia sẻ.');

    $sharedAvatar = 'profile_shared_' . bin2hex(random_bytes(5)) . '.png';
    $uniqueEmail = 'profile_test_' . bin2hex(random_bytes(5)) . '@example.test';
    file_put_contents($avatarDir . '/' . $sharedAvatar, $png);
    $requiredColumns = $pdo->query("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND IS_NULLABLE = 'NO' AND COLUMN_DEFAULT IS NULL AND EXTRA NOT LIKE '%auto_increment%'")->fetchAll(PDO::FETCH_COLUMN);
    $peerInsertColumns = ['email', 'password', 'name', 'avatar', 'status'];
    profile_test_assert(array_diff($requiredColumns, $peerInsertColumns) === [], 'INSERT peer thiếu cột NOT NULL không có DEFAULT theo schema thử.');
    $model->beginTransaction();
    try {
        $model->updateProfile($userId, 'Profile test', $sharedAvatar);
        $insert = $pdo->prepare('INSERT INTO users (email, password, name, avatar, status) VALUES (:email, :password, :name, :avatar, 1)');
        $insert->execute([
            'email' => $uniqueEmail, 'password' => password_hash('ProfileTest123', PASSWORD_DEFAULT),
            'name' => 'Profile peer', 'avatar' => $sharedAvatar,
        ]);
        profile_test_assert($model->isAvatarReferencedByAnotherUser($sharedAvatar, $userId), 'Phải nhận biết ảnh còn được user khác tham chiếu.');
        $model->updateProfile($userId, 'Profile test', '');
        if (!$model->isAvatarReferencedByAnotherUser($sharedAvatar, $userId)) delete_avatar_file($sharedAvatar);
        profile_test_assert(is_file($avatarDir . '/' . $sharedAvatar), 'Phải giữ file khi user khác còn tham chiếu.');
        $deletePeer = $pdo->prepare('DELETE FROM users WHERE email = :email');
        $deletePeer->execute(['email' => $uniqueEmail]);
        profile_test_assert(!$model->isAvatarReferencedByAnotherUser($sharedAvatar, $userId), 'Ảnh phải hết tham chiếu sau khi bỏ user còn lại.');
        if (!$model->isAvatarReferencedByAnotherUser($sharedAvatar, $userId)) delete_avatar_file($sharedAvatar);
        profile_test_assert(!file_exists($avatarDir . '/' . $sharedAvatar), 'Phải xóa ảnh cũ khi không còn tham chiếu.');

        $initialVersion = (int) $user['session_version'];
        $model->updateProfile($userId, 'Profile test', (string) ($user['avatar'] ?? ''));
        profile_test_assert($model->findById($userId)['name'] === 'Profile test', 'Cập nhật tên trong transaction thất bại.');
        $version = $model->updatePassword($userId, password_hash('ProfileTest123', PASSWORD_DEFAULT));
        profile_test_assert($version === $initialVersion + 1, 'Không tăng session_version.');
        $model->rollBack();
    } catch (Throwable $error) {
        $model->rollBack();
        throw $error;
    }
    profile_test_assert(validate_profile_name('  An  ') === 'An', 'Chuẩn hóa tên thất bại.');
    profile_test_assert(validate_profile_password([
        'current_password' => 'Current123', 'new_password' => 'NewPassword123',
        'password_confirm' => 'NewPassword123',
    ], password_hash('Current123', PASSWORD_DEFAULT)) === 'NewPassword123', 'Kiểm tra mật khẩu thất bại.');
    profile_test_assert(!$model->isAvatarReferencedByAnotherUser('', $userId), 'Ảnh mặc định rỗng không được xem là ảnh chia sẻ.');
    echo "OK: profile model, upload/delete, rollback cleanup, avatar reference, ignored fields và session marker trên DB thử đã xác minh.\n";
} finally {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    $iterator = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($tempRoot, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST
    );
    foreach ($iterator as $path) {
        if ($path->isDir()) rmdir($path->getPathname());
        else unlink($path->getPathname());
    }
    if (is_dir($tempRoot)) rmdir($tempRoot);
}
