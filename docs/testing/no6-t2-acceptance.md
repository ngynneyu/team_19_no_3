# Nghiệm thu CV-T2-06 · No6 · Danh sách và tìm kiếm khách hàng

[Issue #8](https://github.com/ngynneyu/team_19_no_3/issues/8) · B-BB-01 phần T2 · Vinh thực hiện · Uyên review

## Bàn giao

| Tệp | Thay đổi |
| --- | --- |
| [`final-api/app/model/customer.php`](../../final-api/app/model/customer.php) | Đọc khách theo ID User do controller xác thực. Dùng PDO prepared statement, nhóm bốn điều kiện `LIKE` sau điều kiện chủ sở hữu và sắp xếp `id DESC`. Các ký tự `%`, `_` và `!` trong từ khóa được tìm theo nghĩa đen. |
| [`final-api/app/controller/customers.php`](../../final-api/app/controller/customers.php) | `GET /app/controller/customers.php?q=...` dùng `require_user_auth()` để lấy ID từ phiên, kiểm tra `q` và trả JSON chuẩn với `data.items` và `data.total`. |
| [`final-frontend/src/App.vue`](../../final-frontend/src/App.vue) | Thêm đường dẫn `#customers` từ màn hình phiên User hiện tại. Mở trực tiếp đường dẫn sẽ kiểm tra phiên trước khi hiện danh sách. |
| [`final-frontend/src/components/CustomerList.vue`](../../final-frontend/src/components/CustomerList.vue) | Tìm, xóa từ khóa, hiển thị tổng và bảng mã, họ tên, phân loại, email, SĐT. Có trạng thái tải, có dữ liệu, rỗng và lỗi. |
| [`docs/testing/no6-t2-acceptance.md`](no6-t2-acceptance.md) | Ca kiểm thử, lệnh tái hiện và kết quả đối chiếu. |

Vue gọi `api.searchCustomers()` từ [`src/services/api.js`](../../final-frontend/src/services/api.js). API dùng các cột `id`, `code`, `name`, `customer_type`, `email`, `phone` từ bảng `customers`.

## Đối chiếu dữ liệu mẫu

Import lần lượt `01_admins_users.sql`, `02_customers.sql` và `03_orders_activities.sql` vào DB thử theo [hướng dẫn SQL tích hợp](../../database/04_integration.md). Hai User mẫu là `user01@example.test` (ID 1) và `user02@example.test` (ID 2). Dùng mật khẩu mẫu trong hướng dẫn đó.

Ngày 15/12/2026, số dòng dưới đây khớp giữa MySQL 8.4.13, PHP trả qua HTTP và màn hình Vue trên Chrome. ID trong bảng được đối chiếu giữa SQL và JSON. Các tên ở ca trùng mã và tên tiếng Việt cũng được kiểm tra trên UI.

| Từ khóa | User 1 | User 2 |
| --- | --- | --- |
| Trống hoặc chỉ có khoảng trắng | 24 dòng, ID 24 → 1 | 24 dòng, ID 48 → 25 |
| `KH0000` (một phần mã) | 9 dòng, ID 9 → 1 | 3 dòng, ID 27 → 25 |
| `Đặng` (tên có dấu) | 1 dòng, ID 3 · Đặng Hoàng Phúc | 1 dòng, ID 27 · Đặng Minh Phúc |
| `Nguyễn Văn An` (chỉ khớp User 1) | 1 dòng, ID 1 | 0 dòng |
| `Nguyễn Hải An` (chỉ khớp User 2) | 0 dòng | 1 dòng, ID 25 |
| `customer001@` (một phần email) | 1 dòng, ID 1 | 1 dòng, ID 25 |
| `0900000001` (SĐT) | 1 dòng, ID 1 | 1 dòng, ID 25 |
| `KH00001` (cùng mã, khác chủ) | 1 dòng, ID 1 · Nguyễn Văn An | 1 dòng, ID 25 · Nguyễn Hải An |
| `KH00002` (khách chưa có đơn) | 1 dòng, ID 2 | 1 dòng, ID 26 |
| `KH-KHONG-CO-04` | 0 dòng | 0 dòng |
| `%` hoặc `_` (ký tự tìm theo nghĩa đen) | 0 dòng | 0 dòng |

Chạy truy vấn dưới đây trong DB thử để đối chiếu theo từng User. Đổi `@keyword` theo bảng trên. Với `KH00001`, mỗi khách có 4 đơn mẫu. Với `KH00002`, cả hai khách đều có 0 đơn và vẫn xuất hiện trong No6.

```sql
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
SET @owner = 1;
SET @keyword = REGEXP_REPLACE('Đặng', '^[[:space:]]+|[[:space:]]+$', '');
SET @pattern = REPLACE(@keyword, '!', '!!');
SET @pattern = REPLACE(@pattern, '%', '!%');
SET @pattern = CONCAT('%', REPLACE(@pattern, '_', '!_'), '%');

SELECT id, code, name, customer_type, email, phone
FROM customers
WHERE user_id = @owner
  AND (@keyword = ''
       OR code LIKE @pattern ESCAPE '!'
       OR name LIKE @pattern ESCAPE '!'
       OR email LIKE @pattern ESCAPE '!'
       OR phone LIKE @pattern ESCAPE '!')
ORDER BY id DESC;

SELECT c.user_id, c.id, c.code, COUNT(o.id) AS order_count
FROM customers AS c
LEFT JOIN orders AS o ON o.customer_id = c.id AND o.user_id = c.user_id
WHERE c.user_id IN (1, 2) AND c.code IN ('KH00001', 'KH00002')
GROUP BY c.user_id, c.id, c.code
ORDER BY c.user_id, c.id;
```

API giữ `null` cho email hoặc SĐT thiếu. Bảng Vue hiển thị dấu `—` ở các ô đó. Tài khoản thử riêng có 0 khách trả `{ "items": [], "total": 0 }` và hiển thị “Bạn chưa có khách hàng nào.” Tìm từ khóa không khớp bằng User có khách hiển thị thông báo riêng.

## Kiểm thử API trực tiếp

Khởi động PHP và Vue từ thư mục gốc trong hai terminal. Dùng cùng hostname `127.0.0.1` để phiên và CORS hoạt động.

```powershell
php -S 127.0.0.1:8000 -t final-api
```

```powershell
Set-Location final-frontend
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

Chạy lệnh sau trong PowerShell với DB thử. Nhập mật khẩu tài khoản mẫu khi được hỏi và tạo cookie jar riêng trong thư mục tạm.

```powershell
$api = 'http://127.0.0.1:8000/app/controller'
$jarDir = (New-Item -ItemType Directory -Path (Join-Path $env:TEMP ('no6-' + [guid]::NewGuid())))
$u1 = Join-Path $jarDir.FullName 'user01.cookie'
$u2 = Join-Path $jarDir.FullName 'user02.cookie'
$admin = Join-Path $jarDir.FullName 'admin.cookie'
$demoPassword = Read-Host 'Mat khau seed'

function Login-No6Sample($identifier, $jar) {
    @{ identifier = $identifier; password = $demoPassword } |
        ConvertTo-Json -Compress |
        curl.exe -sS -o NUL -w 'HTTP %{http_code}\n' -c $jar --json '@-' "$api/login.php"
}

curl.exe -sS -w '\nHTTP %{http_code}\n' "$api/customers.php"
Login-No6Sample 'admin001' $admin
curl.exe -sS -w '\nHTTP %{http_code}\n' -b $admin "$api/customers.php"
Login-No6Sample 'user01@example.test' $u1
Login-No6Sample 'user02@example.test' $u2
curl.exe -sS -w '\nHTTP %{http_code}\n' -b $u1 "$api/customers.php?q=KH00001&user_id=2"
curl.exe -sS -w '\nHTTP %{http_code}\n' -b $u2 "$api/customers.php?q=KH00001&user_id=1"
curl.exe -sS -w '\nHTTP %{http_code}\n' -b $u1 "$api/customers.php?q=%C4%90%E1%BA%B7ng"
```

| Ca | Kỳ vọng và kết quả |
| --- | --- |
| Chưa đăng nhập | HTTP 403, `errors.reason = session_required`, `data = null`. |
| Phiên Admin hợp lệ | HTTP 403, `errors.reason = wrong_role`, `data = null`. Truy cập `#customers` hiện form đăng nhập và lời nhắc dùng tài khoản User. |
| User 1 gửi `user_id=2` | HTTP 200, chỉ có ID 1 khi tìm `KH00001`. |
| User 2 gửi `user_id=1` | HTTP 200, chỉ có ID 25 khi tìm `KH00001`. |
| Gửi ID User kia kèm họ tên chỉ có ở User đó | HTTP 200, danh sách rỗng theo cả hai chiều. |
| Sau khi hủy phiên User phía PHP | Gửi lại cookie cũ nhận HTTP 403, `errors.reason = session_required`. Đăng nhập lại trả 24 khách của đúng User. |
| `q` gồm 100 hoặc 101 ký tự tiếng Việt | 100 ký tự trả HTTP 200. 101 ký tự trả HTTP 422 với `errors.q`. |
| `q[]`, POST vào endpoint danh sách | Lần lượt HTTP 422 với `errors.q` và HTTP 405. |

Ca hủy phiên đã chạy bằng `destroy_app_session()` trong môi trường thử, trên chính phiên được cấp khi đăng nhập qua HTTP. Khi [issue #7](https://github.com/ngynneyu/team_19_no_3/issues/7) có `logout.php`, gửi `POST $api/logout.php` bằng cùng phiên User, thêm CSRF header nếu endpoint yêu cầu, rồi chạy lại `GET $api/customers.php` với cookie cũ và khi trình duyệt đã bỏ cookie. Cả hai phải trả 403 `session_required`. Sau khi có Home chính thức, kiểm tra lại liên kết “Khách hàng” từ Home User.

## Kết quả trên trình duyệt và lệnh trước PR

- Chrome nhận đúng kết quả của cả hai User cho các từ khóa trong bảng. Đã kiểm tra mở từ màn hình phiên, tải lại `#customers`, quay về `#home` và xóa từ khóa về 24 dòng.
- Khi chặn API rồi tìm `KH00001`, màn hình hiển thị lỗi. Nhập `KH0000` vào ô mà chưa gửi, bỏ chặn và bấm “Thử lại”. Danh sách có đúng 1 dòng của `KH00001`. Bấm “Tìm kiếm” mới gửi `KH0000` và hiện 9 dòng với User 1.
- Chrome hiển thị trạng thái đang tải khi giữ phản hồi API. HTTP 500, HTML trả với HTTP 422 và phản hồi HTTP 200 có dòng `null` đều hiện thông báo không tải được. Phản hồi lỗi HTTP 422 đúng hợp đồng hiện lời nhắc về từ khóa.
- Mở lại `#customers` sau khi xóa cookie hiện form và lời nhắc đăng nhập. Xóa cookie ngay trên danh sách rồi gửi từ khóa cũng đưa về form. Đăng nhập lại khôi phục quyền tìm kiếm.
- Ở chiều rộng 390 px, thanh tìm kiếm vẫn nằm trong màn hình và bảng cuộn ngang riêng.
- Bộ kiểm thử API client đạt 20/20. PHP 8.6.0 lint 12 tệp đạt. Vue build thành công với Node.js 26.14.0 và Vite 8.4.1.

```powershell
Get-ChildItem final-api -Recurse -Filter '*.php' | ForEach-Object {
    php -l $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "PHP lint error: $($_.FullName)" }
}
Set-Location final-frontend
npm.cmd ci
node --test tests/api.test.js
npm.cmd run build
```

`npm.cmd run build` chạy cùng lệnh build với `npm run build` trên Windows PowerShell. Khi đính kèm ảnh minh chứng lên issue, dùng ảnh của hai User tìm `KH00001` và ảnh các trạng thái cần đối chiếu, tránh hiển thị giá trị cookie.
