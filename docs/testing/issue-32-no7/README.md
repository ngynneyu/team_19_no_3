# CV-T4-05 · Nghiệm thu No7

Ngày 21/12/2026 · Vinh (B) · Nhánh thử `feature/no7-customer-create` bắt đầu từ `main` tại `e0cd0cc`. [Issue #32](https://github.com/ngynneyu/team_19_no_3/issues/32) · [Đặc tả No7](../../requirements/No3_quan_ly_khach_hang_crm.md#no7user-khách-hàng--đăng-ký)

## Luồng thao tác

1. Mở `http://127.0.0.1:5173/` bằng User mẫu đang hoạt động. Chọn **Khách hàng → Đăng ký khách hàng** để vào `/#customers/new`. Form mặc định Lead, mã để trống sẽ được sinh lúc lưu.
2. Nhập tên và ít nhất một liên hệ. Bấm **Xác nhận** để PHP kiểm tra định dạng, chuẩn hóa và kiểm tra trùng theo User. Lỗi liên hệ tổng hợp hiện trên form, lỗi từng ô hiện ngay dưới ô tương ứng. Bước này giữ nguyên số bản ghi khách.
3. Bước **Xác nhận thông tin** hiển thị dữ liệu chỉ đọc sau chuẩn hóa. **Sửa lại** giữ nội dung gốc đã nhập. **Đăng ký** yêu cầu PHP kiểm tra lại và thêm khách trong giao dịch.
4. **Hoàn tất** hiển thị mã đã lưu và đường về Trang chủ. Tải lại khi đang nhập hoặc xác nhận sẽ mở form trống. Khi kết nối gián đoạn ở bước lưu, bấm **Đăng ký** lần nữa sẽ gửi lại cùng biểu mẫu.

[Ảnh bước xác nhận](01-xac-nhan.png) · [Ảnh bước hoàn tất](02-hoan-tat.png)

## Hợp đồng API và bàn giao

Vue dùng `openCustomerForm({ signal })` và `submitCustomerForm({ action, formId, fields, csrfToken, signal })` từ [api.js](../../../final-frontend/src/services/api.js). URL API đã chạy là `http://127.0.0.1:8000/app/controller/customer-create.php`. Vue và PHP dùng cùng hostname `127.0.0.1`.

| Phương thức | Đầu vào | Kết quả thành công |
| --- | --- | --- |
| GET | Cookie phiên User hoạt động | HTTP 200, `data.csrf_token` và `data.form_id` |
| POST | JSON có `form_id`, `action: "validate"`, các trường của biểu mẫu và header `X-CSRF-Token` | HTTP 200, các trường đã chuẩn hóa trong `data` |
| POST | Cùng hợp đồng với `action: "create"` | HTTP 201, `data.id` và `data.code`. Gửi lại cùng biểu mẫu và cùng dữ liệu trong phiên trả lại kết quả lần lưu trước |

Các trường nhận từ biểu mẫu là `code`, `name`, `customer_type`, `email`, `phone`, `facebook_url` và `note`. Cả hai POST dùng chung hàm kiểm tra PHP. `user_id` lấy từ `require_user_auth(db())`. Endpoint đăng ký tạo bản ghi mới theo phiên và bỏ qua các trường `id`, `user_id` thừa trong request.

```json
{"success":true,"code":201,"message":"Bạn đã đăng ký thành công khách hàng.","data":{"id":49,"code":"KH00004"},"errors":{}}
```

```json
{"success":false,"code":422,"message":"Vui lòng kiểm tra dữ liệu.","data":null,"errors":{"email":"Email đã có ở khách hàng KH00004 – Khách mẫu."}}
```

HTTP 403 có `errors.reason` là `session_required`, `wrong_role` hoặc `invalid_csrf`. No7 dùng helper trong `app/common/session.php` cùng hợp đồng với #57 và #58. HTTP 409 báo form hết hiệu lực hoặc đã được dùng với dữ liệu khác. Token, cookie và mật khẩu nằm ngoài minh chứng.

| Bàn giao | Vị trí và cách sử dụng |
| --- | --- |
| No8 | Hình thức ba bước trong [CustomerCreate.vue](../../../final-frontend/src/components/CustomerCreate.vue), chuẩn hóa trong [customer-input.php](../../../final-api/app/controller/customer-input.php). No8 cần kiểm mã bắt buộc và kiểm trùng có loại trừ chính khách đang sửa. |
| No9 / Uyên | Đề xuất gắn khối chăm sóc trong component màn Chi tiết khách hàng của No9. Component cha truyền `customerId` là `customers.id`. No7 trả ID này ở `data.id`; bảng và khóa ngoại hiện có dùng `customer_id`. PHP của No9 cần kiểm tra ID cùng User từ phiên trước khi đọc/ghi. Chờ thống nhất tên tệp và vị trí ghép với Uyên. |

## Kết quả trên DB thử và Chrome

PHP 8.6.0, Node.js 26.14.0, Vite 8.4.1, Chrome và MySQL 8.4.13 trong container riêng. Đã nạp bộ seed 01–03, kiểm dấu nhận diện DB từ CLI và cả hai PHP server trước khi tạo hai User thử. Ca đồng thời giữ khóa dòng User để hai request độc lập cùng chờ trước khi được xử lý. Các bản ghi do test tạo đã được dọn theo ID User thử, còn 4 User và 48 khách seed.

| Nhóm | Cách thử và kỳ vọng | Kết quả thực tế |
| --- | --- | --- |
| Quyền và CSRF | Thiếu phiên, Admin, thiếu token, token sai và token từ phiên khác. Gửi dữ liệu đúng khi thử token để tách khỏi lỗi nhập | HTTP 403 với lý do phù hợp, số khách giữ nguyên |
| Ranh giới và kiểm ở bước cuối | Tên 100/101, mã 20/21, ghi chú 1.000/1.001. Bỏ liên hệ, gửi mã sai, email sai, SĐT thiếu 0 hoặc có chữ, URL sai miền trực tiếp ở POST create | Giá trị biên hợp lệ qua xác nhận. Các giá trị sai trả 422 vào đúng trường, không phát sinh khách |
| Một liên hệ, chuẩn hóa và mốc thời gian | Đăng ký riêng bằng email, SĐT và Facebook. Đối chiếu SQL, loại 1 và 2 | Email thường, số `0901234567`, liên hệ thiếu ghi NULL. Lead có `converted_at` NULL, Khách hàng có `converted_at = created` |
| Mã và phạm vi User | Tạo `KH00001`, `KH00003`, `ABC-99` rồi để trống mã. Gửi thêm ID và user_id khác trong request. User khác dùng lại mã/email/SĐT | User đầu nhận `KH00004`. Bản ghi thuộc User trong phiên. User khác dùng lại được và tự sinh theo dãy của mình |
| Trùng và gửi lại | Thử email hoa/thường, SĐT chấm/dấu cách ở cả hai bước. Tạo trùng từ phiên khác sau Xác nhận. Gửi lại form Facebook-only | 422 chỉ ra trường, mã và tên khách cùng chủ. Gửi lặp trả cùng ID và chỉ một hàng được thêm |
| Đồng thời | Hai phiên cùng User gửi hai yêu cầu qua cổng PHP 8000 và 8001 | Cả hai trả 201. Sinh `KH00008` và `KH00009` |
| Phiên hết quyền | Dùng lại phiên đã logout, khóa User đang có phiên rồi gửi tiếp | Cả hai trả 403 `session_required` |
| Form và lỗi mạng | Vào từ No6, thấy trạng thái tải. Thử lỗi tên, lỗi thiếu liên hệ, chặn yêu cầu rồi cho phép thử lại. Xác nhận chỉ đọc, ghi chú HTML hiển thị dạng chữ. Sửa lại và F5 | Giá trị nhập giữ khi lỗi hoặc sửa lại. F5 mở form mới. Không có dòng khách trước khi đăng ký |
| Hoàn tất và đổi phiên | Bấm Đăng ký hai lần. Giữ phản hồi Xác nhận của User cũ trên Chrome rồi đổi sang User khác và phát sự kiện đồng bộ phiên | Chỉ lưu một Lead, có đường về Home. Form mới trống, phản hồi cũ không hiển thị dữ liệu |

**Nghiệm thu lần đầu tại `9f46f1b`** · 7/7 nhóm API tích hợp, 3/3 nhóm trên Chrome, 20/20 tệp PHP qua lint, 35/35 ca `php tests/php/helpers.php`, 26/26 test frontend. `npm.cmd ci` và build Vue thành công.

```powershell
# Từ gốc repo
Get-ChildItem final-api, tests/php -Recurse -Filter *.php |
  ForEach-Object { php -l $_.FullName; if ($LASTEXITCODE -ne 0) { throw "Lint failed" } }
php tests/php/helpers.php
Set-Location final-frontend
npm.cmd ci
node --test --test-forbid-only "tests/**/*.test.js"
npm.cmd run build
```

## Kiểm tra lại theo review PR #59

Bản thử của lượt review đầu được đưa lên PR tại `19e3125`. [Comment của Uyên](https://github.com/ngynneyu/team_19_no_3/pull/59#issuecomment-7911322127)

- **Đổi phiên A → B.** Test component trì hoãn cả hai lần đọc phiên. Khi nhận tín hiệu đổi phiên, No7 đóng form A. Lần đọc đầu lỗi HTTP 500, form vẫn đóng và hiện **Thử lại**. Trong lúc chờ thử lại, form vẫn đóng. Khi nhận 200 của B, No7 mở form trống. Đã kiểm tra lại trên Chrome với PHP và MySQL thật, dùng DevTools trả 500 cho lần đọc phiên đầu.
- **CSRF.** No7 dùng đúng nội dung `session.php` của #57 và #58. HTTP trên No7 trả 403 `invalid_csrf` khi thiếu token, token sai hoặc thuộc phiên khác. Token hợp lệ tiếp tục đăng ký được.
- **Ghi đồng thời, trùng tại bước lưu và gửi lặp.** Hai phiên gửi đồng thời nhận `KH00008` và `KH00009`, DB tăng đúng hai dòng của User thử. Trùng phát sinh sau xác nhận trả 422 ở trường email, số dòng giữ 7 → 7. Gửi lại cùng form đều trả 201 với cùng ID, số dòng giữ 8 → 8 sau lần gửi lại. [Log HTTP và SQL đã rút gọn](review-http-sql.txt)

Đạt 7/7 nhóm API, ca đổi phiên trên Chrome, 19/19 tệp PHP qua lint, 35/35 ca helper và 27/27 test frontend. `npm.cmd ci` và build Vue thành công.

## Kiểm tra bản ghép sau PR #57

Ngày 22/12/2026, ghép nhánh No7 tại `19e3125` với `main` tại `56aa8eb` và xử lý xung đột ở `App.vue`. Luồng đọc phiên của khách vẫn chạy khi tab nhận tín hiệu đồng bộ. Nếu User đang ở `#customers/new`, No7 xác nhận lại phiên trước khi mở form. Hai luồng sử dụng chung helper CSRF sẵn có trên `main`. [Review tích hợp của Uyên](https://github.com/ngynneyu/team_19_no_3/pull/59#issuecomment-7935066504)

| Hồi quy | Kết quả trên bản ghép |
| --- | --- |
| No3 · Tab khách đang ở `#register` khi phiên chuyển sang User | Test component xác nhận giữ nháp nếu lần đọc phiên trả 401, bỏ form cũ và bỏ qua phản hồi đến muộn khi đã chuyển sang User. Trên Chrome, đổi phiên qua PHP rồi phát tín hiệu đồng bộ đưa tab về `#profile` và gỡ form đăng ký. |
| No7 · Đổi phiên A → B, đọc phiên lỗi 500 | Test component và Chrome đều đạt. Form đóng trong lúc kiểm tra, tiếp tục đóng khi trả 500 và hiện **Thử lại**. Khi API xác nhận B, No7 mở form trống cho B. |

PHP 8.6.0, MySQL 8.4.13 với dữ liệu seed riêng, Chrome, Node.js 26.14.0 và Vite 8.4.1. Đạt **38/38 test frontend**, **25/25 tệp PHP qua lint**, **35/35 ca helper**, `npm.cmd ci` và Vue build.

CI của bản ghép sẽ chạy sau khi push commit lên PR #59. PR #56 vẫn đang mở và được theo dõi riêng.
