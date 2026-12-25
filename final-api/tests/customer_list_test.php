<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}
if (getenv('CRM_RUN_DB_TESTS') !== '1' || !($marker = getenv('CRM_TEST_DB_MARKER'))) {
    fwrite(STDERR, "Set CRM_RUN_DB_TESTS and CRM_TEST_DB_MARKER for a dedicated test DB.\n");
    exit(1);
}

require_once __DIR__ . '/../app/controller/customers.php';

function check(bool $ok, string $message): void
{
    if (!$ok) {
        throw new RuntimeException("FAILED: $message");
    }
    echo "OK  $message\n";
}

function expectError(int $status, callable $operation, string $message): void
{
    try {
        $operation();
    } catch (ApiException $error) {
        check($error->status === $status && ($status !== 409
            || $error->getMessage() === 'Khách hàng đã có đơn hàng, không thể xóa.'), $message);
        return;
    }
    throw new RuntimeException("Expected HTTP $status: $message");
}

$pdo = db();
check(hash_equals($marker, (string) $pdo->query('SELECT marker FROM crm_test_marker WHERE id = 1')->fetchColumn()),
    'Verified isolated fixture DB before writes');
date_default_timezone_set('Asia/Ho_Chi_Minh');
$model = new CustomerModel($pdo);
$today = date('Y-m-d');
$list = fn(int $owner, array $query = []) => $model->searchForUser($owner, customer_list_filters($query), $today);
$ids = fn(array $page) => array_column($page['items'], 'id');

foreach ([1 => range(24, 1), 2 => range(48, 25)] as $owner => $expected) {
    $first = $list($owner);
    $last = $list($owner, ['page' => '2', 'per_page' => '20']);
    check($first['total'] === 24 && $ids($first) === array_slice($expected, 0, 10), "Seed user $owner has 24 customers, first 10 IDs descending");
    check($last['total'] === 24 && $ids($last) === array_slice($expected, 20), "Seed user $owner last page has 4 IDs at 20/page");
    foreach (['KH00001', 'Nguyễn', 'customer001@', '900000001'] as $keyword) {
        $query = $pdo->prepare('SELECT id FROM customers WHERE user_id = ? AND
            (code LIKE ? OR name LIKE ? OR email LIKE ? OR phone LIKE ?) ORDER BY id DESC');
        $pattern = "%$keyword%";
        $query->execute([$owner, $pattern, $pattern, $pattern, $pattern]);
        $expectedMatches = $query->fetchAll(PDO::FETCH_COLUMN);
        $found = $list($owner, ['q' => $keyword, 'per_page' => '20']);
        check($found['total'] === count($expectedMatches) && $ids($found) === array_slice($expectedMatches, 0, 20),
            "Seed user $owner keyword $keyword matches SQL, total={$found['total']}");
    }
    check($list($owner, ['q' => 'zzz-not-a-customer'])['total'] === 0, "Seed user $owner no match");
}

$tag = bin2hex(random_bytes(5));
$owners = [];
$trigger = null;
$insertUser = $pdo->prepare("INSERT INTO users (email, password, name, avatar, status) VALUES (?, ?, 'No6 fixture', '', 1)");
$insertCustomer = $pdo->prepare('INSERT INTO customers (user_id, code, name, customer_type, email, created, next_contact_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)');
$customer = function (int $owner, string $code, int $type, string $created, ?string $next) use ($insertCustomer, $pdo): int {
    $insertCustomer->execute([$owner, $code, "Khách $code", $type, strtolower($code) . '@example.test', $created, $next]);
    return (int) $pdo->lastInsertId();
};
$activity = $pdo->prepare("INSERT INTO customer_activities (user_id, customer_id, activity_type, activity_at, content)
    VALUES (?, ?, 1, '2026-01-01 08:00:00', 'No6 fixture')");
$order = $pdo->prepare('INSERT INTO orders (user_id, customer_id, order_code, order_date, product_name,
    quantity, unit_price, total_amount, payment_status, paid_amount) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, 0)');
$count = function (string $table, int $owner, int $id) use ($pdo): int {
    $column = $table === 'customers' ? 'id' : 'customer_id';
    $query = $pdo->prepare("SELECT COUNT(*) FROM $table WHERE user_id = ? AND $column = ?");
    $query->execute([$owner, $id]);
    return (int) $query->fetchColumn();
};

try {
    $hash = password_hash($tag, PASSWORD_DEFAULT);
    foreach (['a', 'b'] as $suffix) {
        $insertUser->execute(["no6-$tag-$suffix@example.test", $hash]);
        $owners[] = (int) $pdo->lastInsertId();
    }
    [$owner, $other] = $owners;
    $yesterday = date('Y-m-d', strtotime('yesterday'));
    $tomorrow = date('Y-m-d', strtotime('tomorrow'));
    $older = $customer($owner, 'CARE-OLD', 1, "$yesterday 23:59:59", "$yesterday 23:59:59");
    $due = $customer($owner, 'CARE-DUE', 2, "$today 00:00:00", "$today 23:59:59");
    $later = $customer($owner, 'CARE-LATER', 1, "$today 23:59:59", "$tomorrow 00:00:00");
    $blank = $customer($owner, 'CARE-NULL', 1, "$tomorrow 00:00:00", null);
    $foreign = $customer($other, 'CARE-DUE', 2, "$today 00:00:00", "$today 23:59:59");
    check($ids($list($owner, ['needs_care' => '1'])) === [$due, $older], 'Only yesterday and tonight 23:59:59 meet Vietnam care cutoff');
    check($ids($list($owner, ['created_from' => $today])) === [$blank, $later, $due], 'From date includes 00:00:00');
    check($ids($list($owner, ['created_to' => $today])) === [$later, $due, $older], 'Through date includes 23:59:59');
    check($ids($list($owner, ['created_from' => $today, 'created_to' => $today])) === [$later, $due], 'Same date includes both endpoints');
    check($ids($list($owner, ['types' => ['1']])) === [$blank, $later, $older]
        && $ids($list($owner, ['types' => ['2']])) === [$due], 'Each classification filters independently');
    check($ids($list($owner, ['q' => 'CARE', 'types' => ['1', '2'], 'created_from' => $today, 'needs_care' => '1', 'user_id' => "$other"])) === [$due],
        'Filters combine with AND and use only the current owner');
    check($ids($list($other, ['q' => 'CARE-DUE'])) === [$foreign], 'Same code belongs to separate owners');

    $order->execute([$owner, $due, 'NO6-1', $today, 'Fixture', 200000, 200000, 1]);
    $order->execute([$owner, $due, 'NO6-2', $today, 'Fixture', 90000, 90000, 4]);
    $order->execute([$owner, $later, 'NO6-3', $today, 'Fixture', 50000, 50000, 4]);
    $activity->execute([$owner, $due]);
    $activity->execute([$owner, $due]);
    $activity->execute([$owner, $older]);
    $rows = array_column($list($owner)['items'], null, 'id');
    check((int) $rows[$due]['order_count'] === 1 && (int) $rows[$due]['revenue'] === 200000,
        'Mixed orders and two histories yield one order and 200000 revenue');
    foreach ([$later, $blank] as $id) {
        check((int) $rows[$id]['order_count'] === 0 && (int) $rows[$id]['revenue'] === 0, "Canceled-only or no orders retained as zero: $id");
    }
    expectError(409, fn() => $model->delete($owner, $due), 'Reject delete with normal orders');
    expectError(409, fn() => $model->delete($owner, $later), 'Reject delete with canceled order only');
    expectError(404, fn() => $model->delete($owner, $foreign), 'Foreign customer appears missing');
    check($count('customer_activities', $owner, $due) === 2 && $count('orders', $owner, $due) === 2
        && $count('orders', $owner, $later) === 1 && $count('customers', $other, $foreign) === 1, 'Rejected deletes keep children and other owner unchanged');

    $triggerName = "no6_fail_$tag";
    $pdo->exec("CREATE TRIGGER $triggerName BEFORE DELETE ON customers FOR EACH ROW
        BEGIN IF OLD.id = $older THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'no6 rollback fixture'; END IF; END");
    $trigger = $triggerName;
    try {
        $model->delete($owner, $older);
        throw new RuntimeException('Forced delete should fail');
    } catch (PDOException $error) {
        check($error->getCode() === '45000', 'Injected failure after deleting history');
    }
    check($count('customers', $owner, $older) === 1 && $count('customer_activities', $owner, $older) === 1,
        'Rollback restores customer and history');
    $pdo->exec("DROP TRIGGER $trigger");
    $trigger = null;
    $model->delete($owner, $older);
    check($count('customers', $owner, $older) === 0 && $count('customer_activities', $owner, $older) === 0,
        'Valid delete removes customer and history together');

    for ($i = 0; $i < 11; $i++) {
        $customer($owner, "PAGE-$i", 1, "$today 00:00:00", null);
    }
    $lastPage = ['page' => '2', 'q' => 'PAGE-'];
    $second = $list($owner, $lastPage);
    check(count($ids($second)) === 1 && $second['total'] === 11, 'Fixture has two pages');
    $onPageTwo = $ids($second)[0];
    $model->delete($owner, $onPageTwo);
    $after = $list($owner, $lastPage);
    check($after['page'] === 1 && $after['total'] === 10 && count($ids($after)) === 10,
        'Deleting the only row on page two returns page one, total 10');
} finally {
    if ($trigger !== null) {
        $pdo->exec("DROP TRIGGER $trigger");
    }
    foreach ($owners as $owner) {
        foreach (['orders', 'customer_activities', 'customers', 'users'] as $table) {
            $column = $table === 'users' ? 'id' : 'user_id';
            $pdo->prepare("DELETE FROM $table WHERE $column = ?")->execute([$owner]);
        }
    }
}
