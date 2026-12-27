<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

$base = rtrim(getenv('CRM_TEST_BASE_URL') ?: 'http://127.0.0.1:8000/app/controller', '/');
if (!preg_match('~\Ahttp://(?:127\.0\.0\.1|localhost):[0-9]+/app/controller\z~', $base)) {
    throw new RuntimeException('Use a local PHP test server under /app/controller.');
}

function request(
    string $method, string $path, array &$cookies, ?array $body = null, ?string $csrf = null
): array {
    global $base;
    $headers = ['Accept: application/json'];
    foreach ($cookies as $name => $value) {
        $pairs[] = "$name=$value";
    }
    if (isset($pairs)) {
        $headers[] = 'Cookie: ' . implode('; ', $pairs);
    }
    if ($body !== null) {
        $headers[] = 'Content-Type: application/json';
    }
    if ($csrf !== null) {
        $headers[] = 'X-CSRF-Token: ' . $csrf;
    }
    $raw = file_get_contents("$base/$path", false, stream_context_create(['http' => [
        'method' => $method, 'header' => $headers, 'content' => $body === null ? '' : json_encode($body, JSON_THROW_ON_ERROR),
        'ignore_errors' => true, 'follow_location' => 0, 'timeout' => 5,
    ]]));
    $responseHeaders = http_get_last_response_headers() ?? [];
    foreach ($responseHeaders as $header) {
        if (preg_match('/^Set-Cookie: ([^=]+)=([^;]*)/i', $header, $matches)) {
            $cookies[$matches[1]] = $matches[2];
        }
    }
    if ($raw === false || !preg_match('/^HTTP\/\S+ (\d{3}) /', $responseHeaders[0] ?? '', $matches)) {
        throw new RuntimeException("Invalid HTTP response from $path");
    }
    $status = (int) $matches[1];
    $json = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
    if (($json['code'] ?? null) !== $status || ($json['success'] ?? null) !== ($status < 400)
        || !isset($json['message'], $json['errors']) || !array_key_exists('data', $json)) {
        throw new RuntimeException("Invalid response envelope from $path");
    }
    return [$status, $json];
}

function check(bool $passed, string $label): void
{
    if (!$passed) {
        throw new RuntimeException("FAILED: $label");
    }
    echo "OK  $label\n";
}

function verify_http_marker(string $marker): void
{
    $run = bin2hex(random_bytes(8));
    $probe = "_crm_test_$run.php";
    $probePath = __DIR__ . '/../app/controller/' . $probe;
    $handle = fopen($probePath, 'x');
    if ($handle === false) {
        throw new RuntimeException('Cannot create temporary DB test probe.');
    }
    try {
        fwrite($handle, <<<'PHP'
    <?php
    require_once __DIR__ . '/../common/api.php';
    require_once __DIR__ . '/../common/db.php';
    api_init();
    $expected = db()->query('SELECT marker FROM crm_test_marker WHERE id = 1')->fetchColumn();
    $supplied = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!in_array($_SERVER['REMOTE_ADDR'], ['127.0.0.1', '::1'], true) || $supplied === ''
        || !is_string($expected) || !hash_equals($expected, $supplied)) {
        throw new ApiException(404, 'Not found.');
    }
    json_response(true, 'DB test marker verified.');
    PHP);
        fclose($handle);
        $guest = [];
        check(request('GET', $probe, $guest, null, $marker)[0] === 200, 'Same test DB marker verified via CLI and HTTP');
    } finally {
        if (is_resource($handle)) {
            fclose($handle);
        }
        if (is_file($probePath)) {
            unlink($probePath);
        }
    }
}
