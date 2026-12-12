<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/../../final-api/app/common/api.php';
require_once __DIR__ . '/../../final-api/app/controller/common.php';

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
