<?php
declare(strict_types=1);

// The caller supplies a scoped lookup, with a row lock when saving.
function order_input(array $body, callable $ownsCustomer): array
{
    $errors = [];
    $values = [];
    $partialError = 'Số tiền đã thanh toán phải lớn hơn 0 và nhỏ hơn thành tiền.';
    $status = $body['payment_status'] ?? null;
    if (!in_array($status, [1, 2, 3, 4, '1', '2', '3', '4'], true)) {
        $errors['payment_status'] = 'Hãy chọn trạng thái thanh toán.';
    } else {
        $values['payment_status'] = (int) $status;
    }

    $rules = [
        'customer_id' => [1, 2147483647, 'Hãy chọn khách hàng.', 'Khách hàng không hợp lệ.'],
        'quantity' => [1, 100000, 'Hãy nhập số lượng.', 'Số lượng phải là số nguyên từ 1 đến 100000.'],
        'unit_price' => [0, 1000000000, 'Hãy nhập đơn giá.', 'Đơn giá phải là số nguyên từ 0 đến 1.000.000.000.'],
    ];
    if (($values['payment_status'] ?? null) === 2) {
        $rules['paid_amount'] = [PHP_INT_MIN, PHP_INT_MAX, 'Hãy nhập số tiền đã thanh toán.', $partialError];
    }
    foreach ($rules as $key => [$min, $max, $missing, $invalid]) {
        $raw = $body[$key] ?? '';
        $pattern = $key === 'paid_amount' ? '/\A-?[0-9]+\z/' : '/\A[0-9]+\z/';
        if ($raw === '') {
            $errors[$key] = $missing;
        } elseif ((!is_string($raw) && !is_int($raw)) || !preg_match($pattern, (string) $raw)
            || (int) $raw < $min || (int) $raw > $max) {
            $errors[$key] = $invalid;
        } elseif ($key === 'paid_amount' && ltrim((string) (int) $raw, '-0') !== ltrim((string) $raw, '-0')) {
            // A decimal outside PHP's integer range is clamped on cast.
            $errors[$key] = $invalid;
        } else {
            $values[$key] = (int) $raw;
        }
    }
    if (isset($values['customer_id']) && !$ownsCustomer($values['customer_id'])) {
        $errors['customer_id'] = 'Khách hàng không hợp lệ.';
    }

    $date = $body['order_date'] ?? '';
    if ($date === '') {
        $errors['order_date'] = 'Hãy nhập ngày đặt hàng.';
    } elseif (!is_string($date) || !preg_match('/\A([1-9]\d{3})-(\d{2})-(\d{2})\z/', $date, $parts)
        || !checkdate((int) $parts[2], (int) $parts[3], (int) $parts[1])) {
        $errors['order_date'] = 'Ngày đặt hàng không hợp lệ.';
    } elseif ($date > date('Y-m-d')) {
        $errors['order_date'] = 'Ngày đặt hàng không được sau hôm nay.';
    }
    $values['order_date'] = $date;

    foreach (['product_name' => 200, 'note' => 1000] as $key => $limit) {
        $raw = $body[$key] ?? '';
        if (!is_string($raw) || !mb_check_encoding($raw, 'UTF-8')) {
            $errors[$key] = 'Giá trị không hợp lệ.';
            continue;
        }
        $edges = $key === 'product_name'
            ? '/\A[\s\x00\x{FEFF}]+|[\s\x00\x{FEFF}]+\z/u'
            : '/\A[\s\x00]+|[\s\x00]+\z/u';
        $raw = preg_replace($edges, '', $raw);
        if ($key === 'product_name' && $raw === '') {
            $errors[$key] = 'Hãy nhập tên sản phẩm.';
        } elseif (mb_strlen($raw, 'UTF-8') > $limit) {
            $errors[$key] = "Không nhập quá $limit ký tự.";
        } else {
            $values[$key] = $raw === '' ? null : $raw;
        }
    }

    if (!$errors) {
        $total = $values['quantity'] * $values['unit_price'];
        $values['total_amount'] = $total;
        $values['paid_amount'] = match ($values['payment_status']) {
            2 => $values['paid_amount'],
            3 => $total,
            default => 0,
        };
        if ($total > 999999999999) {
            $errors['form'] = 'Thành tiền vượt quá giới hạn cho phép.';
        } elseif ($values['payment_status'] === 2 && ($values['paid_amount'] <= 0 || $values['paid_amount'] >= $total)) {
            $errors['form'] = $partialError;
        }
    }
    if ($errors) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', $errors);
    }
    return $values;
}
