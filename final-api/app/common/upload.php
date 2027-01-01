<?php
declare(strict_types=1);

const AVATAR_MAX_BYTES = 2097152; // 2 MB chính xác (2 * 1024 * 1024)

const AVATAR_ALLOWED_TYPES = [
    'jpg' => ['mime' => 'image/jpeg', 'imagetype' => IMAGETYPE_JPEG],
    'jpeg' => ['mime' => 'image/jpeg', 'imagetype' => IMAGETYPE_JPEG],
    'png' => ['mime' => 'image/png', 'imagetype' => IMAGETYPE_PNG],
    'gif' => ['mime' => 'image/gif', 'imagetype' => IMAGETYPE_GIF],
];

function avatar_storage_dir(): string
{
    if (PHP_SAPI === 'cli') {
        $override = getenv('CRM_AVATAR_STORAGE_DIR');
        if (is_string($override) && trim($override) !== '') {
            return rtrim(trim($override), '/\\');
        }
    }
    return dirname(__DIR__, 2) . '/web/avatar';
}

function avatar_temp_dir(): string
{
    if (PHP_SAPI === 'cli') {
        $override = getenv('CRM_AVATAR_TEMP_DIR');
        if (is_string($override) && trim($override) !== '') {
            return rtrim(trim($override), '/\\');
        }
    }
    return rtrim(sys_get_temp_dir(), '/\\') . '/team19_crm_avatar_tmp';
}

function ensure_directory(string $dir): void
{
    if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
        throw new RuntimeException('Cannot create avatar directory.');
    }
}

function avatar_invalid_type_error(): ApiException
{
    return new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', [
        'avatar' => 'Avatar phải là ảnh jpg, jpeg, png hoặc gif.',
    ]);
}

function avatar_too_large_error(): ApiException
{
    return new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', [
        'avatar' => 'Avatar không vượt quá 2MB.',
    ]);
}

function read_avatar_request(): array
{
    $contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
    if ($contentType === 'application/json') {
        return [read_json_body(), null];
    }
    if ($contentType === 'multipart/form-data' && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0 && $_POST === [] && $_FILES === []) {
        throw avatar_too_large_error();
    }
    $file = isset($_FILES['avatar']) && is_array($_FILES['avatar']) ? $_FILES['avatar'] : null;
    return [$_POST, $file];
}

function validate_avatar_upload(array $file, bool $checkUploadedFile = true): array
{
    $error = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($error === UPLOAD_ERR_INI_SIZE || $error === UPLOAD_ERR_FORM_SIZE) {
        throw avatar_too_large_error();
    }
    if ($error === UPLOAD_ERR_NO_TMP_DIR || $error === UPLOAD_ERR_CANT_WRITE || $error === UPLOAD_ERR_EXTENSION) {
        throw new RuntimeException('Server failed to store uploaded file.');
    }
    if ($error !== UPLOAD_ERR_OK) {
        throw avatar_invalid_type_error();
    }

    $tmpName = (string) ($file['tmp_name'] ?? '');
    $originalName = (string) ($file['name'] ?? '');
    if ($tmpName === '' || !is_file($tmpName)) {
        throw avatar_invalid_type_error();
    }
    if ($checkUploadedFile && !is_uploaded_file($tmpName)) {
        throw avatar_invalid_type_error();
    }

    $actualSize = filesize($tmpName);
    if ($actualSize === false || $actualSize <= 0) {
        throw avatar_invalid_type_error();
    }
    if ($actualSize > AVATAR_MAX_BYTES) {
        throw avatar_too_large_error();
    }

    $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
    if (!isset(AVATAR_ALLOWED_TYPES[$ext])) {
        throw avatar_invalid_type_error();
    }

    $expected = AVATAR_ALLOWED_TYPES[$ext];
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($tmpName);
    if (!is_string($mime) || strtolower($mime) !== $expected['mime']) {
        throw avatar_invalid_type_error();
    }

    $imageInfo = @getimagesize($tmpName);
    if (!is_array($imageInfo) || (int) ($imageInfo[2] ?? 0) !== $expected['imagetype']) {
        throw avatar_invalid_type_error();
    }

    return [
        'tmp_name' => $tmpName,
        'ext' => $ext,
        'mime' => $expected['mime'],
        'size' => (int) $actualSize,
        'original_name' => basename($originalName),
        'is_uploaded' => $checkUploadedFile,
    ];
}

function stage_temp_avatar(array $validated): string
{
    $dir = avatar_temp_dir();
    ensure_directory($dir);
    sweep_stale_temp_avatars(7200);

    $tempName = 'tmp_' . bin2hex(random_bytes(16)) . '.' . $validated['ext'];
    $dest = $dir . '/' . $tempName;

    $moved = $validated['is_uploaded']
        ? move_uploaded_file($validated['tmp_name'], $dest)
        : copy($validated['tmp_name'], $dest);

    if (!$moved) {
        throw new RuntimeException('Failed to stage temporary avatar.');
    }
    return $tempName;
}

function commit_avatar_from_validated(array $validated, bool $moveSource = true): string
{
    $dir = avatar_storage_dir();
    ensure_directory($dir);

    $uniqueId = str_replace('.', '', uniqid('av_', true));
    $filename = $uniqueId . '.' . $validated['ext'];
    $dest = $dir . '/' . $filename;

    if ($validated['is_uploaded']) {
        $ok = move_uploaded_file($validated['tmp_name'], $dest);
    } elseif ($moveSource) {
        $ok = rename($validated['tmp_name'], $dest);
    } else {
        $ok = copy($validated['tmp_name'], $dest);
    }

    if (!$ok) {
        throw new RuntimeException('Failed to persist avatar file.');
    }
    return $filename;
}

function is_safe_avatar_filename(string $filename): bool
{
    return $filename !== ''
        && basename($filename) === $filename
        && preg_match('/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|gif)$/i', $filename) === 1;
}

function delete_avatar_file(string $filename): bool
{
    $trimmed = trim($filename);
    if (!is_safe_avatar_filename($trimmed)) {
        return false;
    }
    $path = avatar_storage_dir() . '/' . $trimmed;
    // A scanner or another reader can briefly hold a Windows file lock.
    for ($attempt = 0; $attempt < 3; $attempt++) {
        if ($attempt > 0) {
            usleep(50000);
        }
        clearstatcache(true, $path);
        if (!file_exists($path) || (is_file($path) && @unlink($path))) {
            return true;
        }
    }
    error_log('Avatar cleanup pending, ref=' . hash('sha256', $trimmed));
    return false;
}

function temp_avatar_path(string $tempName): ?string
{
    if (!is_safe_avatar_filename($tempName)) {
        return null;
    }
    $path = avatar_temp_dir() . '/' . $tempName;
    return is_file($path) ? $path : null;
}

function delete_temp_avatar(?string $tempName): void
{
    if (!is_string($tempName) || $tempName === '') {
        return;
    }
    $path = temp_avatar_path($tempName);
    if ($path !== null) {
        @unlink($path);
    }
}

function sweep_stale_temp_avatars(int $maxAgeSeconds = 7200): void
{
    $dir = avatar_temp_dir();
    if (!is_dir($dir)) {
        return;
    }
    $now = time();
    $entries = @scandir($dir);
    if (!is_array($entries)) {
        return;
    }
    foreach ($entries as $entry) {
        if ($entry === '.' || $entry === '..' || !is_safe_avatar_filename($entry)) {
            continue;
        }
        $path = $dir . '/' . $entry;
        $mtime = @filemtime($path);
        if (is_file($path) && is_int($mtime) && ($now - $mtime) > $maxAgeSeconds) {
            @unlink($path);
        }
    }
}
