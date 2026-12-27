<?php
declare(strict_types=1);

// No6 and No11 accept a positive INT or its canonical decimal string.
function require_delete_id(mixed $id, string $message): int
{
    if ((!is_int($id) && !is_string($id)) || !preg_match('/\A[1-9][0-9]{0,9}\z/', (string) $id)
        || (int) $id > 2147483647) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', ['id' => $message]);
    }
    return (int) $id;
}
