<?php
declare(strict_types=1);

function csrf_token(): string
{
    start_app_session();
    return $_SESSION['csrf_token'] ??= bin2hex(random_bytes(32));
}

function require_csrf_token(): void
{
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!hash_equals(csrf_token(), $token)) {
        throw new ApiException(403, 'Phiên của biểu mẫu đã thay đổi. Vui lòng mở lại biểu mẫu.', [
            'reason' => 'csrf_invalid',
        ]);
    }
}
