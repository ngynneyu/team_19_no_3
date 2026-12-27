<?php
declare(strict_types=1);

/** Normalize fields shared by customer registration and editing. */
function customer_input(array $body, bool $requireCode = false): array
{
    $limits = ['code' => 20, 'name' => 100, 'email' => 100, 'phone' => null, 'facebook_url' => 255, 'note' => 1000];
    $values = [];
    $errors = [];

    foreach ($limits as $field => $limit) {
        $value = $body[$field] ?? '';
        if (!is_string($value) || !mb_check_encoding($value, 'UTF-8')) {
            $errors[$field] = 'Giá trị không hợp lệ.';
            continue;
        }
        // Match the BOM trimmed by JavaScript when No11 displays customer names.
        $edges = $field === 'name' ? '/^[\s\x{FEFF}]+|[\s\x{FEFF}]+$/u' : '/^\s+|\s+$/u';
        $value = preg_replace($edges, '', $value);
        if ($limit !== null && mb_strlen($value, 'UTF-8') > $limit) {
            $errors[$field] = "Không nhập quá $limit ký tự.";
            continue;
        }
        $values[$field] = $value === '' ? null : $value;
    }

    if (!isset($errors['code'])) {
        if ($requireCode && $values['code'] === null) {
            $errors['code'] = 'Hãy nhập mã khách hàng.';
        } elseif ($values['code'] !== null && !preg_match('/\A[A-Z0-9-]+\z/', $values['code'])) {
            $errors['code'] = 'Mã chỉ gồm chữ in hoa, số và dấu gạch ngang.';
        }
    }
    if (!isset($errors['name']) && $values['name'] === null) {
        $errors['name'] = 'Hãy nhập tên khách hàng.';
    }

    $type = $body['customer_type'] ?? null;
    if (!in_array($type, [1, 2, '1', '2'], true)) {
        $errors['customer_type'] = 'Hãy chọn phân loại.';
    }

    if (isset($values['email'])) {
        if (!filter_var($values['email'], FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Email không đúng định dạng.';
        }
        $values['email'] = strtolower($values['email']);
    }
    if (isset($values['phone'])) {
        $values['phone'] = preg_replace('/[\s.-]+/u', '', $values['phone']);
        if (!preg_match('/\A0[0-9]{9,10}\z/', $values['phone'])) {
            $errors['phone'] = 'Số điện thoại phải gồm 10–11 chữ số và bắt đầu bằng 0.';
        }
    }
    if (isset($values['facebook_url'])
        && (!preg_match('~\Ahttps://(?:facebook\.com|www\.facebook\.com|fb\.com)/~', $values['facebook_url'])
            || !filter_var($values['facebook_url'], FILTER_VALIDATE_URL))) {
        $errors['facebook_url'] = 'Link Facebook không hợp lệ.';
    }
    if ($errors !== []) {
        throw new ApiException(422, 'Vui lòng kiểm tra dữ liệu.', $errors);
    }
    $values['customer_type'] = (int) $type;
    return $values;
}
