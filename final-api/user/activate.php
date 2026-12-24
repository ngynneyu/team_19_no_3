<?php
declare(strict_types=1);

require_once __DIR__ . '/../app/common/mail.php';

function normalize_frontend_base_url(?string $candidate): string
{
    $default = 'http://localhost:5173';
    $raw = trim((string) ($candidate ?? ''));
    if ($raw === '' || filter_var($raw, FILTER_VALIDATE_URL) === false) {
        return $default;
    }
    $parts = parse_url($raw);
    if (!is_array($parts)) {
        return $default;
    }
    $scheme = strtolower((string) ($parts['scheme'] ?? ''));
    $host = (string) ($parts['host'] ?? '');
    if (!in_array($scheme, ['http', 'https'], true) || $host === '') {
        return $default;
    }
    if (isset($parts['user']) || isset($parts['pass']) || isset($parts['fragment'])) {
        return $default;
    }
    return rtrim($raw, '/');
}

function build_frontend_activate_redirect_url(array $query, ?string $configuredFrontendUrl = null): string
{
    $base = normalize_frontend_base_url($configuredFrontendUrl ?? app_env('APP_FRONTEND_URL', ''));
    if (!array_key_exists('token', $query)) {
        return $base . '/#activate';
    }
    $rawToken = $query['token'];
    if (!is_string($rawToken) || strlen($rawToken) > 256) {
        return $base . '/#activate?token=';
    }
    return $base . '/#activate?token=' . rawurlencode($rawToken);
}

$scriptReal = realpath($_SERVER['SCRIPT_FILENAME'] ?? '');
$fileReal = realpath(__FILE__);
if ($scriptReal !== false && $fileReal !== false && $scriptReal === $fileReal) {
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method !== 'GET') {
        http_response_code(405);
        header('Allow: GET');
        header('Content-Type: text/plain; charset=utf-8');
        header('Cache-Control: no-store');
        echo 'Method Not Allowed';
        exit;
    }

    header('Cache-Control: no-store');
    header('Referrer-Policy: no-referrer');
    header('X-Content-Type-Options: nosniff');
    header('Location: ' . build_frontend_activate_redirect_url($_GET), true, 302);
    exit;
}
