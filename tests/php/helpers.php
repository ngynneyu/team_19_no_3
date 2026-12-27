<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../../final-api/app/common/api.php';
require_once __DIR__ . '/../../final-api/app/controller/common.php';
require_once __DIR__ . '/../../final-api/app/controller/customer-input.php';
require_once __DIR__ . '/../../final-api/app/controller/customers.php';
require_once __DIR__ . '/../../final-api/app/controller/orders.php';

function expectSame(mixed $expected, mixed $actual, string $label): void
{
    if ($actual !== $expected) {
        throw new RuntimeException(sprintf(
            "%s\nExpected %s, got %s",
            $label,
            var_export($expected, true),
            var_export($actual, true)
        ));
    }
    echo "OK  $label\n";
}

function expectInvalid(string $field, callable $request, string $label): void
{
    try {
        $request();
    } catch (ApiException $error) {
        expectSame([422, true], [$error->status, isset($error->errors[$field])], $label);
        return;
    }
    throw new RuntimeException("$label: expected HTTP 422 for $field");
}

expectSame(['keyword' => '', 'types' => [], 'needs_care' => false, 'page' => 1, 'per_page' => 10],
    customer_list_filters([]), 'No6 mặc định 10 dòng và đầy đủ phân loại');
$filters = order_list_filters(['customer' => "\u{3000}KH0\u{00A0}", 'product' => "\u{2003}",
    'payment_status' => ['1', '1', '2'], 'order_date_from' => '2028-02-29', 'order_date_to' => '2028-02-29']);
expectSame(['KH0', '', ['1', '2'], 1, 10], [$filters['customer'], $filters['product'],
    $filters['payment_status'], $filters['page'], $filters['per_page']], 'No11 trim, bỏ trùng, ngày nhuận và mặc định');
foreach ([
    'customer' => [[], "\xff", str_repeat('ế', 101)], 'product' => [false, ['a']],
    'payment_status' => ['1', ['1', '2', '5'], [['2']], ['a' => '1'], [''], ['01']],
    'order_date_from' => ['2026-02-29', '2026-1-01', []], 'order_date_to' => ['2026-05-32'],
    'page' => ['0', '1000001', '2.0', [], true], 'per_page' => ['5', '15', ['20']],
] as $key => $values) {
    foreach ($values as $i => $bad) {
        expectInvalid($key, fn() => order_list_filters([$key => $bad]), "No11 chặn $key #$i");
    }
}
expectInvalid('order_date_to', fn() => order_list_filters(['order_date_from' => '2026-02-01',
    'order_date_to' => '2026-01-31']), 'No11 chặn khoảng ngày đảo');
expectSame(1000000, order_list_filters(['page' => '1000000', 'per_page' => '20'])['page'], 'No11 biên trang');
foreach ([0, -1, true, 1.5, [], null, '01', '2147483648', '5e2', '+1', '1 ', "1\n"] as $i => $bad) {
    expectInvalid('id', fn() => require_delete_id($bad, 'ID không hợp lệ.'), "No6/11 chặn ID xóa #$i");
}
expectSame(1, require_delete_id(1, 'ID không hợp lệ.'), 'No6/11 nhận ID xóa dạng số nguyên');
expectSame(2147483647, require_delete_id('2147483647', 'ID không hợp lệ.'), 'No6/11 biên ID xóa');
expectSame(['created_from' => '2024-02-29', 'created_to' => '2024-02-29',
    'keyword' => 'Nguyễn', 'types' => ['1', '2'], 'needs_care' => true, 'page' => 2, 'per_page' => 20],
    customer_list_filters(['q' => ' Nguyễn ', 'types' => ['1', '2'], 'created_from' => '2024-02-29',
        'created_to' => '2024-02-29', 'needs_care' => '1', 'page' => '2', 'per_page' => '20']),
    'No6 cho chọn đồng thời hai phân loại và lọc cùng ngày');
foreach (['q' => [1], 'types' => [['1']], 'created_from' => '2026-02-29',
    'created_to' => '2026-1-01', 'needs_care' => '2', 'page' => '0', 'per_page' => '15'] as $key => $value) {
    expectInvalid($key, fn() => customer_list_filters([$key => $value]), "No6 kiểm tra trường $key");
}
try {
    customer_list_filters(['created_from' => '2026-12-26', 'created_to' => '2026-12-25']);
    throw new RuntimeException('No6 must reject reversed dates');
} catch (ApiException $error) {
    expectSame('Ngày tạo từ phải trước hoặc bằng Ngày tạo đến.', $error->errors['created_to'], 'No6 báo đúng lỗi ngày đảo');
}

expectSame(17, positive_integer('17', 'id'), 'ID dạng chuỗi số');
expectInvalid('id', fn() => positive_integer(0, 'id'), 'Từ chối ID bằng 0');
expectInvalid('id', fn() => positive_integer(true, 'id'), 'Từ chối ID dạng boolean');

expectSame(
    ['page' => 1, 'per_page' => 5, 'offset' => 0],
    pagination_params([]),
    'Phân trang mặc định'
);
expectSame(
    ['page' => 3, 'per_page' => 20, 'offset' => 40],
    pagination_params(['page' => '3', 'per_page' => '20']),
    'Tính vị trí bắt đầu trang 3'
);
expectInvalid('page', fn() => pagination_params(['page' => -1]), 'Từ chối trang âm');
expectInvalid('pagination', fn() => pagination_params(['per_page' => 101]), 'Tối đa 100 dòng mỗi trang');
expectInvalid('pagination', fn() => pagination_params(['page' => 1000001]), 'Giới hạn số trang');

expectSame('Cà phê', search_keyword(['q' => '  Cà phê  ']), 'Bỏ khoảng trắng ở hai đầu');
expectSame(str_repeat('ế', 100), search_keyword(['q' => str_repeat('ế', 100)]), 'Chấp nhận 100 ký tự UTF-8');
expectInvalid('q', fn() => search_keyword(['q' => str_repeat('ế', 101)]), 'Từ chối 101 ký tự UTF-8');
expectInvalid('q', fn() => search_keyword(['q' => "\xFF"]), 'Từ chối UTF-8 không hợp lệ');

$customer = ['name' => ' Khách mẫu ', 'customer_type' => 1, 'email' => ' TEST@EXAMPLE.TEST ', 'phone' => '0901.234-567'];
expectInvalid('name', fn() => customer_input(['name' => "\u{FEFF}"] + $customer), 'No7 từ chối tên chỉ có BOM');
expectInvalid('name', fn() => customer_input(['code' => 'KH01', 'name' => " \u{FEFF}\u{00A0}"] + $customer, true),
    'No8 từ chối tên chỉ có BOM xen khoảng trắng');
expectSame('Nguyễn  An', customer_input(['name' => "\u{FEFF} Nguyễn  An \u{FEFF}"] + $customer)['name'],
    'No7 bỏ BOM ở hai đầu, giữ khoảng trắng bên trong tên');
$normalized = customer_input($customer);
expectSame(['Khách mẫu', 'test@example.test', '0901234567', null, null, null],
    array_map(fn($field) => $normalized[$field], ['name', 'email', 'phone', 'code', 'facebook_url', 'note']),
    'No7 chuẩn hóa tên, email, điện thoại và giữ liên hệ rỗng là NULL');
expectSame('09012345678', customer_input(array_replace($customer, ['phone' => '0901 234 5678']))['phone'],
    'No7 nhận SĐT 11 chữ số');
expectSame(100, mb_strlen(customer_input(array_replace($customer, ['name' => str_repeat('ế', 100)]))['name']),
    'No7 nhận tên 100 ký tự UTF-8');
expectSame(str_repeat('A', 20), customer_input($customer + ['code' => str_repeat('A', 20)])['code'],
    'No7 nhận mã 20 ký tự');
expectSame(1000, mb_strlen(customer_input($customer + ['note' => str_repeat('ế', 1000)])['note']),
    'No7 nhận ghi chú 1.000 ký tự');
foreach ([
    ['name', ' '], ['name', str_repeat('ế', 101)], ['customer_type', true], ['customer_type', '3'],
    ['code', str_repeat('A', 21)], ['code', 'a_01'], ['note', str_repeat('ế', 1001)],
    ['email', 'email-sai'], ['email', str_repeat('a', 91) . '@example.test'],
    ['phone', '9012345678'], ['phone', '0901.23x4567'], ['phone', '0901(234)567'],
    ['facebook_url', 'https://facebook.example/profile'], ['facebook_url', 'http://facebook.com/profile'],
    ['facebook_url', 'https://facebook.com/' . str_repeat('a', 235)],
] as [$field, $invalid]) {
    expectInvalid($field, fn() => customer_input(array_replace($customer, [$field => $invalid])),
        "No7 từ chối dữ liệu sai ở $field");
}
foreach (['https://facebook.com/a', 'https://www.facebook.com/a', 'https://fb.com/a'] as $url) {
    expectSame($url, customer_input($customer + ['facebook_url' => $url])['facebook_url'], "No7 nhận $url");
}

require_once __DIR__ . '/../../final-api/app/controller/order-input.php';

$order = [
    'customer_id' => '1', 'product_name' => 'Dịch vụ', 'order_date' => '2024-02-29',
    'quantity' => '2', 'unit_price' => '100000', 'total_amount' => 1,
    'payment_status' => '1', 'paid_amount' => '50000',
];
$validate = fn(array $changes) => order_input($changes + $order, fn(int $id) => $id === 1);
foreach ([1 => 0, 2 => 50000, 3 => 200000, 4 => 0] as $status => $paid) {
    $result = $validate(['payment_status' => $status]);
    expectSame([200000, $paid], [$result['total_amount'], $result['paid_amount']], "No12 trạng thái $status");
}
expectSame(999999999999, $validate(['quantity' => 1001, 'unit_price' => 999000999])['total_amount'], 'No12 đúng trần');
expectInvalid('form', fn() => $validate(['quantity' => 1000, 'unit_price' => 1000000000]), 'No12 vượt trần');
expectInvalid('form', fn() => $validate(['payment_status' => 2, 'paid_amount' => 200000]), 'No12 thu bằng tổng');
foreach (['9223372036854775808', '-9223372036854775809'] as $amount) {
    expectInvalid('paid_amount', fn() => $validate(['payment_status' => 2, 'paid_amount' => $amount]), "No12/13 tràn số $amount");
}
foreach ([(string) PHP_INT_MAX, (string) PHP_INT_MIN] as $amount) {
    expectInvalid('form', fn() => $validate(['payment_status' => 2, 'paid_amount' => $amount]), "No12/13 trong miền int $amount");
}
expectSame(1, $validate(['payment_status' => 2, 'paid_amount' => str_repeat('0', 30) . '1'])['paid_amount'], 'No12/13 bỏ số 0 đầu');
$name = 'A' . "\u{00A0}" . str_repeat('ế', 198);
$note = str_repeat('ộ', 1000);
foreach (["\u{FEFF}", "\u{FEFF}\t\u{FEFF}", "\u{00A0}\u{FEFF}\0\u{3000}"] as $i => $blank) {
    expectInvalid('product_name', fn() => $validate(['product_name' => $blank]), "No12/13 từ chối tên chỉ có BOM và khoảng trắng #$i");
}
expectSame($name, $validate(['product_name' => "\u{FEFF}\t$name\u{3000}\u{FEFF}"])['product_name'],
    'No12/13 bỏ BOM trước khi kiểm giới hạn 200 ký tự và giữ khoảng trắng bên trong');
$padded = $validate(['product_name' => "\u{00A0}$name\u{3000}", 'note' => "\t\u{00A0}$note\u{00A0} "]);
expectSame([$name, $note], [$padded['product_name'], $padded['note']], 'No12/13 cắt khoảng trắng Unicode hai đầu, giữ khoảng trắng giữa');
foreach (['customer_id' => 2, 'quantity' => true, 'unit_price' => '1.1', 'product_name' => ' ',
          'payment_status' => 5, 'order_date' => '2025-02-29', 'note' => str_repeat('ế', 1001)] as $key => $value) {
    expectInvalid($key, fn() => $validate([$key => $value]), "No12 từ chối $key");
}
expectInvalid('code', fn() => customer_input($customer, requireCode: true), 'No8 bắt buộc có mã khách hàng');
expectInvalid('code', fn() => customer_input($customer + ['code' => '  '], requireCode: true), 'No8 từ chối mã chỉ có khoảng trắng');
expectSame('KH-123', customer_input($customer + ['code' => ' KH-123 '], requireCode: true)['code'], 'No8 nhận mã hợp lệ');

$maxEmail = str_repeat('a', 64) . '@' . str_repeat('b', 30) . '.test';
$maxFacebook = 'https://facebook.com/' . str_repeat('c', 234);
$maxValues = customer_input([
    'code' => str_repeat('A', 20), 'name' => str_repeat('ế', 100), 'customer_type' => '2',
    'email' => strtoupper($maxEmail), 'phone' => '0901 234.567-8',
    'facebook_url' => $maxFacebook, 'note' => str_repeat('ế', 1000),
], requireCode: true);
expectSame(
    [20, 100, 2, 100, $maxEmail, '09012345678', 255, 1000],
    [strlen($maxValues['code']), mb_strlen($maxValues['name']), $maxValues['customer_type'], strlen($maxValues['email']),
        $maxValues['email'], $maxValues['phone'], strlen($maxValues['facebook_url']), mb_strlen($maxValues['note'])],
    'No8 chấp nhận và chuẩn hóa các trường ở giới hạn tối đa của No7'
);
