<?php
declare(strict_types=1);

function env_path_is_within(string $path, string $root): bool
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

function is_forbidden_env_path(string $path): bool
{
    $repoRoot = dirname(__DIR__, 3);
    if (env_path_is_within($path, $repoRoot)) {
        return true;
    }
    $docRoot = $_SERVER['DOCUMENT_ROOT'] ?? '';
    if (is_string($docRoot) && trim($docRoot) !== '' && env_path_is_within($path, $docRoot)) {
        return true;
    }
    return false;
}

function app_env_candidate_paths(): array
{
    $explicit = getenv('APP_ENV_FILE');
    if (is_string($explicit) && trim($explicit) !== '') {
        return [trim($explicit)];
    }

    $candidates = [];
    $xdgConfig = getenv('XDG_CONFIG_HOME');
    if (is_string($xdgConfig) && trim($xdgConfig) !== '') {
        $candidates[] = rtrim(trim($xdgConfig), '/\\') . '/team_19_crm/.env';
    }
    $home = getenv('HOME');
    if (is_string($home) && trim($home) !== '') {
        $candidates[] = rtrim(trim($home), '/\\') . '/.config/team_19_crm/.env';
    }
    $userProfile = getenv('USERPROFILE');
    if (is_string($userProfile) && trim($userProfile) !== '') {
        $candidates[] = rtrim(trim($userProfile), '/\\') . '/.config/team_19_crm/.env';
    }
    return array_values(array_unique($candidates));
}

function load_app_env(): void
{
    static $loaded = false;
    if ($loaded) {
        return;
    }
    $loaded = true;

    foreach (app_env_candidate_paths() as $path) {
        if (!is_file($path) || !is_readable($path)) {
            continue;
        }
        if (is_forbidden_env_path($path)) {
            error_log('[mail] Refusing to load env file inside repository or document root.');
            continue;
        }
        $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (!is_array($lines)) {
            continue;
        }
        foreach ($lines as $rawLine) {
            $line = trim($rawLine);
            if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
                continue;
            }
            [$key, $val] = explode('=', $line, 2);
            $key = trim($key);
            $val = trim($val);
            if ($key === '' || preg_match('/^[A-Z0-9_]+$/', $key) !== 1) {
                continue;
            }
            if (strlen($val) >= 2
                && (($val[0] === '"' && $val[strlen($val) - 1] === '"')
                    || ($val[0] === "'" && $val[strlen($val) - 1] === "'"))) {
                $val = substr($val, 1, -1);
            }
            if (getenv($key) === false) {
                putenv($key . '=' . $val);
                $_ENV[$key] = $val;
            }
        }
        break;
    }
}

function app_env(string $key, string $default = ''): string
{
    load_app_env();
    $value = getenv($key);
    return ($value === false || $value === '') ? $default : $value;
}

function mail_config(?array $override = null): array
{
    $base = [
        'transport' => strtolower(app_env('MAIL_TRANSPORT', 'smtp')),
        'host' => app_env('SMTP_HOST', ''),
        'port' => (int) app_env('SMTP_PORT', '587'),
        'encryption' => strtolower(app_env('SMTP_ENCRYPTION', 'tls')),
        'username' => app_env('SMTP_USER', ''),
        'password' => app_env('SMTP_PASS', ''),
        'timeout' => max(2, (int) app_env('SMTP_TIMEOUT', '10')),
        'from_address' => app_env('MAIL_FROM_ADDRESS', ''),
        'from_name' => app_env('MAIL_FROM_NAME', 'Quản lý khách hàng (CRM)'),
        'api_base_url' => app_env('APP_API_BASE_URL', 'http://localhost/final-api'),
    ];
    return $override === null ? $base : array_merge($base, $override);
}

function sanitize_mail_header(string $value): string
{
    return trim(str_replace(["\r", "\n", "\0"], '', $value));
}

function encode_mime_header(string $value): string
{
    $clean = sanitize_mail_header($value);
    if ($clean === '' || preg_match('/^[\x20-\x7E]*$/', $clean) === 1) {
        return $clean;
    }
    return '=?UTF-8?B?' . base64_encode($clean) . '?=';
}

function log_mail_failure(string $recipient, string $reason): void
{
    $recipientHash = substr(hash('sha256', strtolower(trim($recipient))), 0, 12);
    $safeReason = preg_replace('/[\r\n\t]+/', ' ', $reason) ?? 'unknown';
    error_log(sprintf('[mail] send failed (recipient_hash=%s): %s', $recipientHash, $safeReason));
}

function smtp_read_response($socket, array $expectedCodes, string $stage): string
{
    $response = '';
    while (($line = fgets($socket, 1024)) !== false) {
        $response .= $line;
        if (strlen($line) >= 4 && $line[3] === ' ') {
            break;
        }
    }
    if ($response === '') {
        throw new RuntimeException("SMTP empty response at {$stage}");
    }
    $code = (int) substr($response, 0, 3);
    if (!in_array($code, $expectedCodes, true)) {
        throw new RuntimeException("SMTP unexpected status {$code} at {$stage}");
    }
    return $response;
}

function smtp_send_command($socket, string $command, array $expectedCodes, string $stage): string
{
    if (fwrite($socket, $command . "\r\n") === false) {
        throw new RuntimeException("SMTP write failed at {$stage}");
    }
    return smtp_read_response($socket, $expectedCodes, $stage);
}

function send_mail(
    string $to,
    string $subject,
    string $textBody,
    ?string $htmlBody = null,
    ?array $configOverride = null
): bool {
    $toClean = sanitize_mail_header($to);
    if (filter_var($toClean, FILTER_VALIDATE_EMAIL) === false) {
        log_mail_failure($toClean, 'invalid recipient address');
        return false;
    }

    $cfg = mail_config($configOverride);
    if ($cfg['transport'] !== 'smtp') {
        log_mail_failure($toClean, 'unsupported mail transport');
        return false;
    }

    $host = sanitize_mail_header((string) $cfg['host']);
    $port = (int) $cfg['port'];
    $encryption = strtolower((string) $cfg['encryption']);
    $fromAddress = sanitize_mail_header((string) ($cfg['from_address'] ?: $cfg['username']));
    $fromName = (string) $cfg['from_name'];
    $timeout = (int) $cfg['timeout'];

    if ($host === '' || $port <= 0 || $port > 65535 || filter_var($fromAddress, FILTER_VALIDATE_EMAIL) === false) {
        log_mail_failure($toClean, 'incomplete mail configuration');
        return false;
    }

    $remote = ($encryption === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $context = stream_context_create([
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'allow_self_signed' => false,
        ],
    ]);

    $socket = @stream_socket_client($remote, $errno, $errstr, $timeout, STREAM_CLIENT_CONNECT, $context);
    if (!is_resource($socket)) {
        log_mail_failure($toClean, "connection failed (errno={$errno})");
        return false;
    }

    stream_set_timeout($socket, $timeout);

    try {
        smtp_read_response($socket, [220], 'greeting');
        smtp_send_command($socket, 'EHLO localhost', [250], 'ehlo');

        if ($encryption === 'tls') {
            smtp_send_command($socket, 'STARTTLS', [220], 'starttls');
            if (@stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT) !== true) {
                throw new RuntimeException('STARTTLS handshake failed');
            }
            smtp_send_command($socket, 'EHLO localhost', [250], 'ehlo-tls');
        }

        $username = (string) $cfg['username'];
        $password = (string) $cfg['password'];
        if ($username !== '') {
            smtp_send_command($socket, 'AUTH LOGIN', [334], 'auth-init');
            smtp_send_command($socket, base64_encode($username), [334], 'auth-user');
            smtp_send_command($socket, base64_encode($password), [235], 'auth-pass');
        }

        smtp_send_command($socket, "MAIL FROM:<{$fromAddress}>", [250], 'mail-from');
        smtp_send_command($socket, "RCPT TO:<{$toClean}>", [250, 251], 'rcpt-to');
        smtp_send_command($socket, 'DATA', [354], 'data-init');

        $boundary = 'crm_' . bin2hex(random_bytes(12));
        $domain = substr(strrchr($fromAddress, '@') ?: '@localhost', 1);
        $messageId = sprintf('<%s@%s>', bin2hex(random_bytes(12)), sanitize_mail_header($domain));
        $fromHeader = $fromName !== ''
            ? encode_mime_header($fromName) . " <{$fromAddress}>"
            : "<{$fromAddress}>";

        $headers = [
            'Date: ' . date(DATE_RFC2822),
            'Message-ID: ' . $messageId,
            'From: ' . $fromHeader,
            'To: <' . $toClean . '>',
            'Subject: ' . encode_mime_header($subject),
            'MIME-Version: 1.0',
            'Content-Type: multipart/alternative; boundary="' . $boundary . '"',
        ];

        $textEncoded = chunk_split(base64_encode($textBody), 76, "\r\n");
        $htmlContent = $htmlBody ?? nl2br(htmlspecialchars($textBody, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'));
        $htmlEncoded = chunk_split(base64_encode($htmlContent), 76, "\r\n");

        $payload = implode("\r\n", $headers) . "\r\n\r\n"
            . "--{$boundary}\r\n"
            . "Content-Type: text/plain; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . $textEncoded . "\r\n"
            . "--{$boundary}\r\n"
            . "Content-Type: text/html; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . $htmlEncoded . "\r\n"
            . "--{$boundary}--\r\n.\r\n";

        if (fwrite($socket, $payload) === false) {
            throw new RuntimeException('SMTP write failed at data-body');
        }
        smtp_read_response($socket, [250], 'data-end');
        @fwrite($socket, "QUIT\r\n");
        fclose($socket);
        return true;
    } catch (Throwable $exception) {
        log_mail_failure($toClean, $exception->getMessage());
        if (is_resource($socket)) {
            fclose($socket);
        }
        return false;
    }
}

function build_activation_url(string $token, ?array $configOverride = null): string
{
    $cfg = mail_config($configOverride);
    $baseUrl = rtrim((string) $cfg['api_base_url'], '/');
    return $baseUrl . '/user/activate.php?token=' . rawurlencode($token);
}

function send_activation_email(
    string $to,
    string $name,
    string $token,
    ?array $configOverride = null
): bool {
    $subject = '[Quản lý khách hàng (CRM)] Kích hoạt tài khoản';
    $activateUrl = build_activation_url($token, $configOverride);

    $textBody = "Xin chào {$name},\n"
        . "Bạn vừa đăng ký tài khoản bằng email này. Bấm vào liên kết sau để kích hoạt (hiệu lực 24 giờ; quá hạn tài khoản sẽ bị xóa):\n"
        . "{$activateUrl}\n"
        . "Nếu bạn không đăng ký, hãy bỏ qua email này.";

    $safeName = htmlspecialchars($name, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $safeUrl = htmlspecialchars($activateUrl, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $htmlBody = "<p>Xin chào {$safeName},</p>"
        . '<p>Bạn vừa đăng ký tài khoản bằng email này. Bấm vào liên kết sau để kích hoạt (hiệu lực 24 giờ; quá hạn tài khoản sẽ bị xóa):</p>'
        . "<p><a href=\"{$safeUrl}\">{$safeUrl}</a></p>"
        . '<p>Nếu bạn không đăng ký, hãy bỏ qua email này.</p>';

    return send_mail($to, $subject, $textBody, $htmlBody, $configOverride);
}

function send_password_reset_email(
    string $to,
    string $name,
    string $newPassword,
    ?array $configOverride = null
): bool {
    $subject = '[Quản lý khách hàng (CRM)] Mật khẩu mới của bạn';

    $textBody = "Xin chào {$name},\n"
        . "Quản trị viên đã cấp lại mật khẩu mới cho tài khoản của bạn:\n"
        . "Mật khẩu mới: {$newPassword}\n"
        . "Vui lòng đăng nhập và đổi lại mật khẩu ngay tại mục Hồ sơ.\n"
        . "Nếu bạn không yêu cầu cấp lại mật khẩu, vui lòng liên hệ Quản trị viên.";

    $safeName = htmlspecialchars($name, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $safePassword = htmlspecialchars($newPassword, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $htmlBody = "<p>Xin chào {$safeName},</p>"
        . '<p>Quản trị viên đã cấp lại mật khẩu mới cho tài khoản của bạn:</p>'
        . "<p><strong>Mật khẩu mới:</strong> <code>{$safePassword}</code></p>"
        . '<p>Vui lòng đăng nhập và đổi lại mật khẩu ngay tại mục <strong>Hồ sơ</strong>.</p>'
        . '<p>Nếu bạn không yêu cầu cấp lại mật khẩu, vui lòng liên hệ Quản trị viên.</p>';

    return send_mail($to, $subject, $textBody, $htmlBody, $configOverride);
}
