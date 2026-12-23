<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
if (getenv('CRM_RUN_DB_TESTS') !== '1' || !($marker = getenv('CRM_TEST_DB_MARKER'))) {
    fwrite(STDERR, "Set CRM_RUN_DB_TESTS=1 and CRM_TEST_DB_MARKER for a dedicated test database.\n");
    exit(1);
}
require_once __DIR__ . '/../app/common/db.php';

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

$pdo = db();
if (!hash_equals($marker, (string) $pdo->query('SELECT marker FROM crm_test_marker WHERE id = 1')->fetchColumn())) {
    throw new RuntimeException('CLI DB test marker mismatch.');
}
$run = bin2hex(random_bytes(5));
$probe = "_no8_test_$run.php";
$probePath = __DIR__ . '/../app/controller/' . $probe;
$handle = fopen($probePath, 'x');
if ($handle === false) {
    throw new RuntimeException('Cannot create temporary DB test probe.');
}
$userIds = [];
$adminId = null;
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
    unlink($probePath);

    $password = 'No8-' . $run;
    $hash = password_hash($password, PASSWORD_BCRYPT);
    $insertUser = $pdo->prepare("INSERT INTO users (email,password,name,status,avatar) VALUES (?, ?, ?, 1, '')");
    $login = [];
    foreach (['a', 'b'] as $suffix) {
        $login[$suffix] = "$run-$suffix@example.test";
        $insertUser->execute([$login[$suffix], $hash, "No8 $suffix"]);
        $userIds[$suffix] = (int) $pdo->lastInsertId();
    }
    $adminLogin = "no8-$run";
    $pdo->prepare('INSERT INTO admins (login_id,password) VALUES (?,?)')->execute([$adminLogin, $hash]);
    $adminId = (int) $pdo->lastInsertId();
    [$owner, $otherOwner] = array_values($userIds);

    $insertCustomer = $pdo->prepare("INSERT INTO customers
        (user_id, code, name, customer_type, email, phone, facebook_url, note, created, converted_at, next_contact_at)
        VALUES (?, ?, ?, 2, ?, ?, 'https://fb.com/fixture', 'Ban đầu', '2026-01-03 08:00:00',
                '2026-01-04 09:00:00', '2026-12-01 10:00:00')");
    $ids = [];
    foreach ([
        'target' => [$owner, 'SHARED', 'Khách đang sửa', 'target@example.test', '0901234567'],
        'rival' => [$owner, 'TAKEN', 'Khách cùng chủ', 'taken@example.test', '0912345678'],
        'delete' => [$owner, 'REMOVE', 'Khách bị xóa', 'remove@example.test', null],
        'shared' => [$otherOwner, 'SHARED', 'Khách khác chủ', 'target@example.test', '0901234567'],
        'other' => [$otherOwner, 'OTHER', 'Liên hệ chủ khác', 'other@example.test', '0987654321'],
    ] as $key => $row) {
        $insertCustomer->execute($row);
        $ids[$key] = (int) $pdo->lastInsertId();
    }
    ['target' => $id, 'delete' => $removed, 'shared' => $foreign] = $ids;
    $pdo->prepare("INSERT INTO orders (user_id, customer_id, order_code, order_date, product_name, quantity, unit_price, total_amount)
        VALUES (?, ?, 'NO8-ORDER', '2026-01-04', 'Mẫu', 1, 10000, 10000)")->execute([$owner, $id]);
    $pdo->prepare("INSERT INTO customer_activities (user_id, customer_id, activity_type, activity_at, content)
        VALUES (?, ?, 1, '2026-01-05 08:00:00', 'Chăm sóc mẫu')")->execute([$owner, $id]);

    $path = "customer-edit.php?id=$id";
    $select = $pdo->prepare('SELECT * FROM customers WHERE id = ?');
    $row = static function (int $customer) use ($select): array|false {
        $select->execute([$customer]);
        return $select->fetch();
    };
    $readChildren = static function () use ($pdo, $owner, $id): array {
        $children = [];
        foreach (['orders', 'customer_activities'] as $table) {
            $read = $pdo->prepare("SELECT * FROM $table WHERE user_id = ? AND customer_id = ?");
            $read->execute([$owner, $id]);
            $children[] = $read->fetchAll();
        }
        return $children;
    };
    $before = $row($id);
    $foreignBefore = $row($foreign);
    $rivalBefore = $row($ids['rival']);
    $children = $readChildren();
    $count = static fn() => (int) $pdo->query("SELECT COUNT(*) FROM customers WHERE user_id = $owner")->fetchColumn();
    $initialCount = $count();

    foreach (['GET', 'POST', 'PUT'] as $method) {
        [$status, $json] = request($method, $path, $guest);
        check($status === 403 && $json['errors']['reason'] === 'session_required', "Guest $method HTTP 403 session_required");
    }
    $sessions = ['a' => [], 'b' => [], 'another' => [], 'admin' => []];
    foreach (['a' => $login['a'], 'b' => $login['b'], 'another' => $login['a'], 'admin' => $adminLogin] as $key => $identifier) {
        check(request('POST', 'login.php', $sessions[$key], ['identifier' => $identifier, 'password' => $password])[0] === 200,
            "Login fixture $key");
    }
    [$adminStatus, $adminBody] = request('GET', $path, $sessions['admin']);
    check($adminStatus === 403 && $adminBody['errors']['reason'] === 'wrong_role', 'Admin HTTP 403 wrong_role');

    [$status, $json] = request('GET', "$path&user_id=$otherOwner", $sessions['a']);
    $form = $json['data'];
    $fields = $form['fields'];
    $csrf = $form['csrf_token'];
    $payload = $fields + ['form_id' => $form['form_id'], 'user_id' => $otherOwner];
    check($status === 200 && count($fields) === 7 && $fields['name'] === $before['name'], 'GET loads exactly seven own fields');
    [$otherStatus, $otherBody] = request('GET', "customer-edit.php?id=$foreign&user_id=$owner", $sessions['b']);
    check($otherStatus === 200 && $otherBody['data']['fields']['code'] === $fields['code']
        && $otherBody['data']['fields']['name'] !== $fields['name'], 'Same customer code resolves to each user’s own record');
    $missing = request('GET', 'customer-edit.php?id=2147483647', $sessions['b']);
    check($missing[0] === 404 && request('GET', "$path&user_id=$owner", $sessions['b']) === $missing,
        'GET foreign and missing IDs return identical HTTP 404');
    $otherPayload = $otherBody['data']['fields'] + ['form_id' => $otherBody['data']['form_id'], 'user_id' => $owner];
    foreach (['POST', 'PUT'] as $method) {
        check(request($method, "$path&user_id=$owner", $sessions['b'], $otherPayload, $otherBody['data']['csrf_token']) === $missing,
            "$method foreign ID returns identical HTTP 404");
    }
    [$status, $json] = request('PUT', $path, $sessions['a'], $payload);
    check($status === 403 && $json['errors']['reason'] === 'invalid_csrf', 'PUT without CSRF returns 403');
    check(request('PUT', $path, $sessions['a'], $payload, $csrf)[0] === 409, 'Valid PUT before confirmation returns 409');
    foreach ([
        'code' => ['code' => ' '],
        'name' => ['name' => str_repeat('ế', 101)],
        'contact' => ['email' => '', 'phone' => '', 'facebook_url' => null],
    ] as $field => $change) {
        foreach (['POST', 'PUT'] as $method) {
            [$status, $json] = request($method, $path, $sessions['a'], array_replace($payload, $change), $csrf);
            check($status === 422 && isset($json['errors'][$field]), "$method invalid $field returns 422");
        }
    }
    $duplicates = array_replace($payload, ['code' => 'TAKEN', 'email' => ' TAKEN@EXAMPLE.TEST ', 'phone' => '0912-345.678']);
    foreach (['POST', 'PUT'] as $method) {
        [$status, $json] = request($method, $path, $sessions['a'], $duplicates, $csrf);
        check($status === 422 && isset($json['errors']['code'])
            && str_contains($json['errors']['email'] ?? '', 'TAKEN – Khách cùng chủ')
            && str_contains($json['errors']['phone'] ?? '', 'TAKEN – Khách cùng chủ'), "$method normalized duplicate fields return 422");
    }
    $payload['note'] = 'Sửa riêng ghi chú';
    check(request('POST', $path, $sessions['a'], $payload, $csrf)[0] === 200 && $row($id) === $before, 'Confirm note-only, before SQL row unchanged');
    check(request('PUT', 'customer-edit.php?id=' . $ids['rival'], $sessions['a'], $payload, $csrf)[0] === 409
        && request('PUT', $path, $sessions['a'], $payload + ['id' => $ids['rival']], $csrf) === $missing
        && request('PUT', $path, $sessions['a'], $payload + ['id' => $foreign], $csrf) === $missing
        && request('PUT', $path, $sessions['a'], array_replace($payload, ['note' => 'Khác bản xác nhận']), $csrf)[0] === 409,
        'Reject changed URL ID, body ID and valid payload different from confirmation');
    $saved = request('PUT', "$path&user_id=$otherOwner", $sessions['a'], $payload, $csrf);
    $afterNote = $row($id);
    check($saved[0] === 200 && $afterNote['note'] === $payload['note']
        && $afterNote['converted_at'] === $before['converted_at'] && $afterNote['email'] === $before['email']
        && $afterNote['phone'] === $before['phone'], 'PUT note-only ignores supplied owner, keeps contact and conversion date');
    check(request('PUT', $path, $sessions['a'], $payload, $csrf) === $saved && $row($id) === $afterNote && $count() === $initialCount,
        'Repeated PUT returns same receipt, leaves SQL row and customer count unchanged');
    $pdo->prepare('UPDATE customers SET note = ? WHERE id = ? AND user_id = ?')
        ->execute(['Ghi chú đã đổi sau lần lưu đầu', $id, $owner]);
    $newerRow = $row($id);
    check(request('PUT', $path, $sessions['a'], $payload, $csrf) === $saved && $row($id) === $newerRow,
        'Retry of an already saved form leaves a newer edit intact');

    $write = static function (array $changes) use ($path, &$sessions): array {
        [, $json] = request('GET', $path, $sessions['a']);
        $form = $json['data'];
        $input = array_replace($form['fields'], $changes) + ['form_id' => $form['form_id']];
        check(request('POST', $path, $sessions['a'], $input, $form['csrf_token'])[0] === 200, 'Confirm change HTTP 200');
        return request('PUT', $path, $sessions['a'], $input, $form['csrf_token']);
    };
    check($write(['customer_type' => 1, 'code' => 'OTHER', 'phone' => '0987.654-321', 'email' => ' OTHER@EXAMPLE.TEST '])[0] === 200,
        'Customer with an order can become Lead and reuse fields of another owner');
    $lead = $row($id);
    check($lead['customer_type'] === 1 && $lead['converted_at'] === null
        && $lead['phone'] === '0987654321' && $lead['email'] === 'other@example.test', 'SQL confirms Lead, converted_at NULL, normalized contacts');
    check($write(['customer_type' => 2, 'phone' => '', 'email' => '', 'facebook_url' => 'https://fb.com/edit'])[0] === 200,
        'Lead to Customer HTTP 200 with Facebook as sole contact');
    $converted = $row($id);
    check($converted['customer_type'] === 2 && $converted['converted_at'] !== null && $converted['converted_at'] !== $before['converted_at']
        && $converted['email'] === null && $converted['phone'] === null, 'SQL confirms new conversion timestamp and NULL blank contacts');
    check($write(['note' => 'Giữ ngày chuyển đổi'])[0] === 200 && $row($id)['converted_at'] === $converted['converted_at'],
        'Repeated Customer classification preserves converted_at');
    check($converted['created'] === $before['created'] && $converted['next_contact_at'] === $before['next_contact_at']
        && $converted['user_id'] === $owner && $readChildren() === $children, 'Created, next contact, owner, order and activity rows remain identical');
    printf("SQL target type/converted_at: %d / %s -> %d / NULL -> %d / %s; created=%s; next_contact_at=%s; orders=%d; activities=%d\n",
        $before['customer_type'], $before['converted_at'], $lead['customer_type'], $converted['customer_type'],
        $converted['converted_at'], $converted['created'], $converted['next_contact_at'], count($children[0]), count($children[1]));

    [, $json] = request('GET', $path, $sessions['a']);
    $form = $json['data'];
    $race = array_replace($form['fields'], ['code' => 'RACE']) + ['form_id' => $form['form_id']];
    check(request('POST', $path, $sessions['a'], $race, $form['csrf_token'])[0] === 200, 'Confirm available code before another session claims it');
    [, $new] = request('GET', 'customer-create.php', $sessions['another']);
    $newForm = $new['data'];
    check(request('POST', 'customer-create.php', $sessions['another'], [
        'action' => 'create', 'form_id' => $newForm['form_id'], 'code' => 'RACE', 'name' => 'Khách cạnh tranh',
        'customer_type' => 1, 'email' => 'race@example.test',
    ], $newForm['csrf_token'])[0] === 201, 'Second session creates conflicting code through No7');
    $preRace = $row($id);
    [$status, $json] = request('PUT', $path, $sessions['a'], $race, $form['csrf_token']);
    check($status === 422 && isset($json['errors']['code']) && $row($id) === $preRace, 'PUT rechecks duplicate after confirmation, SQL unchanged');

    $removePath = "customer-edit.php?id=$removed";
    [, $json] = request('GET', $removePath, $sessions['a']);
    $form = $json['data'];
    $input = $form['fields'] + ['form_id' => $form['form_id']];
    check(request('POST', $removePath, $sessions['a'], $input, $form['csrf_token'])[0] === 200, 'Confirm record before external delete');
    $pdo->prepare('DELETE FROM customers WHERE id = ? AND user_id = ?')->execute([$removed, $owner]);
    check(request('PUT', $removePath, $sessions['a'], $input, $form['csrf_token'])[0] === 404 && $row($removed) === false,
        'PUT after delete returns 404 and does not recreate row');
    check($count() === $initialCount && $row($foreign) === $foreignBefore && $row($ids['rival']) === $rivalBefore,
        'Final SQL count matches; foreign and other same-owner customer rows unchanged');

    request('POST', 'logout.php', $sessions['another']);
    [$status, $json] = request('PUT', $path, $sessions['another'], $payload, $csrf);
    check($status === 403 && $json['errors']['reason'] === 'session_required', 'After logout PUT returns 403 session_required');
    $pdo->prepare('UPDATE users SET status = 2 WHERE id = ?')->execute([$owner]);
    [$status, $json] = request('POST', $path, $sessions['a'], $payload, $csrf);
    check($status === 403 && $json['errors']['reason'] === 'session_required', 'Locked session POST returns 403 session_required');
} finally {
    if (is_resource($handle)) {
        fclose($handle);
    }
    if (is_file($probePath)) {
        unlink($probePath);
    }
    foreach ($userIds as $userId) {
        foreach (['orders', 'customer_activities', 'customers', 'users'] as $table) {
            $column = $table === 'users' ? 'id' : 'user_id';
            $pdo->prepare("DELETE FROM $table WHERE $column = ?")->execute([$userId]);
        }
    }
    if ($adminId !== null) {
        $pdo->prepare('DELETE FROM admins WHERE id = ?')->execute([$adminId]);
    }
}
echo "No8 HTTP/SQL suite passed. Run fixtures cleaned.\n";
