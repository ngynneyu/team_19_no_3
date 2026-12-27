<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
require_once __DIR__ . '/../app/common/db.php';
require_once __DIR__ . '/../app/common/upload.php';

$ref = $argv[1] ?? '';
if (!preg_match('/^[a-f0-9]{64}$/D', $ref)) {
    throw new InvalidArgumentException('Supply the avatar cleanup reference from the server log.');
}
foreach (new DirectoryIterator(avatar_storage_dir()) as $file) {
    $name = $file->getFilename();
    if (!is_safe_avatar_filename($name) || hash('sha256', $name) !== $ref) {
        continue;
    }
    $check = db()->prepare('SELECT 1 FROM users WHERE avatar = ? LIMIT 1');
    $check->execute([$name]);
    if ($check->fetchColumn() || $file->isLink()) {
        throw new RuntimeException('Refusing to remove a referenced avatar or symbolic link.');
    }
    exit(delete_avatar_file($name) ? 0 : 1);
}
echo "No matching avatar.\n";
