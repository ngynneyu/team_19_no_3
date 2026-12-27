<?php
declare(strict_types=1);

/**
 * Start a hardened PHP session once per request.
 */
function start_app_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    if (headers_sent()) {
        throw new RuntimeException('Cannot start session after headers have been sent.');
    }

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.cookie_httponly', '1');

    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (int) ($_SERVER['SERVER_PORT'] ?? 0) === 443;

    session_name('CRM_SID');
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'domain' => '',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);

    session_start();
}

/**
 * Destroy session data, expire the session cookie, and close the session.
 */
function destroy_app_session(): void
{
    start_app_session();
    $_SESSION = [];

    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', [
            'expires' => time() - 42000,
            'path' => $params['path'] ?: '/',
            'domain' => $params['domain'] ?: '',
            'secure' => (bool) $params['secure'],
            'httponly' => (bool) $params['httponly'],
            'samesite' => $params['samesite'] ?: 'Lax',
        ]);
    }

    session_destroy();
}

/**
 * Build public avatar URL from stored filename, or null when empty.
 */
function format_user_avatar_url(?string $avatar): ?string
{
    $trimmed = trim((string) $avatar);
    if ($trimmed === '') {
        return null;
    }
    return '/web/avatar/' . ltrim($trimmed, '/');
}

/**
 * Store authenticated User payload into $_SESSION['user'] with regenerated ID.
 */
function login_user_session(array $user, string $lastLoginFormatted): array
{
    start_app_session();
    session_regenerate_id(true);
    $_SESSION = [];

    $payload = [
        'id' => (int) $user['id'],
        'email' => (string) $user['email'],
        'name' => (string) $user['name'],
        'avatar' => (string) ($user['avatar'] ?? ''),
        'avatar_url' => format_user_avatar_url($user['avatar'] ?? null),
        'last_login' => $lastLoginFormatted,
        'role' => 'user',
        'session_version' => (int) ($user['session_version'] ?? 0),
    ];
    $_SESSION['user'] = $payload;

    return public_session_payload($payload);
}

/**
 * Store authenticated Admin payload into $_SESSION['admin'] with regenerated ID.
 */
function login_admin_session(array $admin, string $lastLoginFormatted): array
{
    start_app_session();
    session_regenerate_id(true);
    $_SESSION = [];

    $payload = [
        'id' => (int) $admin['id'],
        'login_id' => (string) $admin['login_id'],
        'last_login' => $lastLoginFormatted,
        'role' => 'admin',
    ];
    $_SESSION['admin'] = $payload;

    return public_session_payload($payload);
}

/**
 * Format session state for frontend header/home consumption without internal fields.
 */
function public_session_payload(array $sessionAccount): array
{
    if (($sessionAccount['role'] ?? '') === 'admin') {
        return [
            'role' => 'admin',
            'login_id' => (string) $sessionAccount['login_id'],
            'last_login' => (string) $sessionAccount['last_login'],
        ];
    }

    // Public UI marker only. Login resets $_SESSION, including this marker.
    // Generate lazily so existing signed-in users also get a stable value.
    $_SESSION['session_marker'] ??= bin2hex(random_bytes(16));
    return [
        'role' => 'user',
        'session_marker' => $_SESSION['session_marker'],
        'name' => (string) $sessionAccount['name'],
        'avatar_url' => $sessionAccount['avatar_url'] ?? null,
        'last_login' => (string) $sessionAccount['last_login'],
    ];
}

/**
 * Return the active authenticated session account, re-checking user status in DB.
 * Returns null if unauthenticated, expired, or if the user is no longer active.
 */
function current_auth(?PDO $pdo = null): ?array
{
    start_app_session();

    if (isset($_SESSION['user']) && is_array($_SESSION['user'])) {
        $userSession = $_SESSION['user'];
        $userId = (int) ($userSession['id'] ?? 0);
        if ($userId <= 0) {
            destroy_app_session();
            return null;
        }

        $connection = $pdo ?? db();
        $stmt = $connection->prepare('SELECT id, email, name, avatar, status, session_version FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $userId]);
        $freshUser = $stmt->fetch();

        if ($freshUser === false || (int) $freshUser['status'] !== 1
            || (int) $freshUser['session_version'] !== (int) ($userSession['session_version'] ?? 0)) {
            destroy_app_session();
            return null;
        }

        $_SESSION['user']['email'] = (string) $freshUser['email'];
        $_SESSION['user']['name'] = (string) $freshUser['name'];
        $_SESSION['user']['avatar'] = (string) ($freshUser['avatar'] ?? '');
        $_SESSION['user']['avatar_url'] = format_user_avatar_url($freshUser['avatar'] ?? null);

        return $_SESSION['user'];
    }

    if (isset($_SESSION['admin']) && is_array($_SESSION['admin'])) {
        $adminSession = $_SESSION['admin'];
        $adminId = (int) ($adminSession['id'] ?? 0);
        if ($adminId <= 0) {
            destroy_app_session();
            return null;
        }

        $connection = $pdo ?? db();
        $stmt = $connection->prepare('SELECT id, login_id, actived_flag FROM admins WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $adminId]);
        $freshAdmin = $stmt->fetch();

        if ($freshAdmin === false || (int) $freshAdmin['actived_flag'] !== 1) {
            destroy_app_session();
            return null;
        }

        $_SESSION['admin']['login_id'] = (string) $freshAdmin['login_id'];
        return $_SESSION['admin'];
    }

    return null;
}

/**
 * Require any valid session (Admin or active User); throw HTTP 401 otherwise.
 */
function require_session_auth(?PDO $pdo = null): array
{
    $auth = current_auth($pdo);
    if ($auth === null) {
        throw new ApiException(401, 'Vui lòng đăng nhập lại.');
    }
    return $auth;
}

/**
 * Require an active User session for User endpoints (No6, No11, etc.).
 * Throws HTTP 403 with errors.reason = session_required or wrong_role.
 */
function require_user_auth(?PDO $pdo = null): array
{
    $auth = current_auth($pdo);
    if ($auth === null) {
        throw new ApiException(403, 'Vui lòng đăng nhập lại.', ['reason' => 'session_required']);
    }
    if (($auth['role'] ?? '') !== 'user') {
        throw new ApiException(403, 'Vui lòng đăng nhập bằng tài khoản User.', ['reason' => 'wrong_role']);
    }
    return $auth;
}

/**
 * Require an active Admin session for Admin endpoints.
 * Throws HTTP 403 with errors.reason = session_required or wrong_role.
 */
function require_admin_auth(?PDO $pdo = null): array
{
    $auth = current_auth($pdo);
    if ($auth === null) {
        throw new ApiException(403, 'Vui lòng đăng nhập lại.', ['reason' => 'session_required']);
    }
    if (($auth['role'] ?? '') !== 'admin') {
        throw new ApiException(403, 'Vui lòng đăng nhập bằng tài khoản Admin.', ['reason' => 'wrong_role']);
    }
    return $auth;
}

/**
 * Return the session-bound CSRF token, creating one if missing.
 */
function csrf_token(): string
{
    start_app_session();
    if (!isset($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token']) || strlen($_SESSION['csrf_token']) < 32) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

/**
 * Verify a supplied CSRF token against the current session token.
 */
function verify_csrf_token(?string $token): bool
{
    start_app_session();
    if (!is_string($token) || $token === '') {
        return false;
    }
    $expected = $_SESSION['csrf_token'] ?? '';
    if (!is_string($expected) || $expected === '') {
        return false;
    }
    return hash_equals($expected, $token);
}

/**
 * Require a valid X-CSRF-Token header (or csrf_token POST field) on state-changing requests.
 */
function require_csrf_token(): void
{
    $headerToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;
    $postToken = isset($_POST['csrf_token']) && is_string($_POST['csrf_token']) ? $_POST['csrf_token'] : null;
    $supplied = is_string($headerToken) && $headerToken !== '' ? $headerToken : $postToken;
    if (!verify_csrf_token($supplied)) {
        throw new ApiException(
            403,
            'Phiên làm việc hoặc mã CSRF không hợp lệ. Vui lòng tải lại trang.',
            ['reason' => 'invalid_csrf']
        );
    }
}
