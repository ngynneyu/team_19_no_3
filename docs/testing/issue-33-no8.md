# Nghiệm thu No8 · Sửa khách hàng

**Issue** [#33](https://github.com/ngynneyu/team_19_no_3/issues/33) · **Phụ trách** Vinh · **Reviewer** Uyên

**Bản đã kiểm** mã nguồn tại `c5953909e700cc8161d21f429bbee331f7ef7789` trên nhánh `feature/no8-customer-edit`, gốc `14da964e6de680ef9ac2b986d8e76b0d0c5110a6`. SHA cuối và kết quả CI được ghi trong mô tả [PR #62](https://github.com/ngynneyu/team_19_no_3/pull/62). No7 [#32](https://github.com/ngynneyu/team_19_no_3/issues/32) và phần lịch sử No9 [#34](https://github.com/ngynneyu/team_19_no_3/issues/34) đã ghép vào `main`.

## Luồng và quy tắc

- Từ danh sách No6, chọn **Sửa**; từ chi tiết No9, chọn **Sửa khách hàng**. Hai liên kết cùng mở `/#customers/edit?id=<id>`. Form nạp 7 trường, dùng lại bước **Nhập thông tin → Xác nhận thông tin → Hoàn tất** của No7. **Sửa lại** giữ bản nháp, **Trở về trang chủ** mở `/#home`.
- Mã là bắt buộc khi sửa, tối đa 20 ký tự A–Z, 0–9 và gạch ngang. Dùng lại giới hạn của No7 cho tên, phân loại, email, điện thoại, Facebook và ghi chú. Email lưu chữ thường, bỏ khoảng trắng/dấu chấm/gạch ngang khỏi số điện thoại. Cần ít nhất một liên hệ hợp lệ. Các liên hệ để trống lưu `NULL`. Kiểm trùng cùng chủ ở cả hai bước và bỏ qua ID đang sửa. Lỗi email hoặc điện thoại trùng ghi mã và tên khách cùng chủ.
- Lead lên Khách hàng nhận `NOW()` khi `converted_at` đang `NULL`. Khách hàng giữ nguyên ngày đã có khi phân loại giữ nguyên. Chủ động chuyển về Lead thì đặt `converted_at = NULL`, kể cả khách đang có đơn. Đây là hành vi No8 theo #33 trong khi điểm nghiệp vụ tổng thể vẫn mở. UPDATE chỉ ghi trường form và mốc chuyển đổi. Chủ, `created`, `next_contact_at`, đơn và lịch sử chăm sóc được giữ nguyên.
- PHP lấy quyền bằng `require_user_auth($pdo)` với kết nối `db()`. Đọc và ghi theo cặp `id, user_id` của phiên. PHP gắn mỗi form với ID đã mở, kiểm CSRF và lưu biên nhận theo form. Lần gửi lại cùng dữ liệu đã lưu trả về biên nhận. MySQL khóa dòng User và bản ghi đích khi ghi, kiểm lại bản ghi và ràng buộc trùng trong giao dịch.

## Hợp đồng API

Môi trường đã chạy Chrome dùng Vue `http://127.0.0.1:18033/#customers/edit?id=1` và API `http://127.0.0.1:18033/app/controller/customer-edit.php?id=1`. Bản build dùng `VITE_API_BASE_URL=/app/controller/`, PHP dùng cấu hình cổng/DB thử riêng. Origin `127.0.0.1:18033` được thêm vào allowlist của bản sao thử. Công cụ gọi của dự án là `src/services/api.js`; cookie phiên được gửi theo cấu hình chung.

| Phương thức | Đầu vào | Kết quả |
|---|---|---|
| GET | `id` trên query | `200`, trả `data.fields` gồm `code`, `name`, `customer_type`, `email`, `phone`, `facebook_url`, `note`, kèm `data.form_id` và `data.csrf_token`. |
| POST | Cùng `id`, JSON gồm 7 trường + `form_id`, header `X-CSRF-Token` | `200`, trả trường đã chuẩn hóa để hiện bước chỉ đọc. |
| PUT | Cùng `id`, JSON gồm 7 trường đã xác nhận + `form_id`, header `X-CSRF-Token` | `200`, trả `data.id`, `data.code`; `409` khi form sai/hết hiệu lực hoặc dữ liệu hợp lệ chưa được xác nhận. |

Ví dụ body POST và PUT dùng dữ liệu giả lập.

```json
{"form_id":"<đã che>","code":"KH00001","name":"Khách mẫu","customer_type":2,"email":"khach@example.test","phone":null,"facebook_url":null,"note":"Đã cập nhật ghi chú"}
```

```text
PUT /app/controller/customer-edit.php?id=1 → HTTP 200
{"success":true,"code":200,"message":"Bạn đã cập nhật thành công khách hàng.","data":{"id":1,"code":"KH00001"},"errors":{}}

POST /app/controller/customer-edit.php?id=1 với code rỗng → HTTP 422
{"success":false,"code":422,"message":"Vui lòng kiểm tra dữ liệu.","data":null,"errors":{"code":"Hãy nhập mã khách hàng."}}
```

| Lỗi | Phản hồi và hành vi màn hình |
|---|---|
| Thiếu phiên, đã logout, User bị khóa | `403 session_required`, về đăng nhập. |
| Phiên Admin | `403 wrong_role`, chỉ dẫn đăng nhập bằng User. |
| Thiếu hoặc sai CSRF | `403 invalid_csrf`, yêu cầu mở lại form. |
| Không tồn tại hoặc ID thuộc User khác | Cùng phản hồi `404 Không tìm thấy khách hàng.`, quay về danh sách No6. |
| Vi phạm trường hoặc thiếu toàn bộ liên hệ | `422`, hiện tại ô tương ứng hoặc phía trên form với `errors.contact`, giữ bản nháp. |
| Không tải được form | Hiện lỗi và nút thử mở lại. Lỗi mạng ở bước xác nhận hoặc lưu giữ bước hiện tại để gửi lại. |

## Kết quả nghiệm thu local

**Môi trường** Windows · PHP 8.6.0 · MySQL 8.4.13 trong container riêng · Node.js 26.14.0 · Vue 3.5.47 · Vite 8.4.1 · Chrome headless. DB nạp mẫu 01–03 với FK bật. Suite HTTP/SQL tạo hai User, một Admin và dữ liệu riêng cho mỗi lần chạy, đối chiếu cùng dấu DB ở CLI và PHP trước khi ghi. Trình duyệt dùng hai User seed và hai khách mã `KH00001` (ID 1 và 25) trên bản sao DB thử.

| Ca | Thao tác | Mong đợi và thực tế |
|---|---|---|
| Nhập liệu và ràng buộc | Xóa mã, xóa ba liên hệ, thử tên quá dài. Nhập mã, email viết hoa và số có dấu phân cách của khách khác cùng chủ. | POST và PUT đều trả `422` đúng trường, lỗi liên hệ trùng chỉ rõ mã/tên. Biên tên 100, mã 20, email 100, Facebook 255, ghi chú 1.000 và số 11 hợp lệ. |
| Xác nhận, quay lại sửa, lưu lặp | Giữ nguyên liên hệ, chỉ thay ghi chú; gọi PUT thiếu xác nhận hoặc dùng dữ liệu khác bản đã xác nhận. | POST hợp lệ giữ SQL nguyên. PUT thiếu hoặc khác bản xác nhận trả `409`. Lưu đúng trả `200`, gửi lại cùng form trả cùng biên nhận và số khách giữ nguyên. |
| Chuyển đổi và quan hệ | Đổi khách có đơn sang Lead, rồi đổi lại thành Khách hàng và sửa tiếp một lần. Dùng liên hệ thuộc User khác và thử chỉ có Facebook. | Cho phép cả hai chiều. Ngày chuyển đổi từ có giá trị sang `NULL`, rồi nhận mốc mới và được giữ ở lần sửa tiếp. Mã/điện thoại/email có thể trùng giữa hai User. Email và điện thoại trống lưu `NULL`. Đơn, lịch sử, chủ, ngày tạo và hẹn chăm sóc giữ nguyên. |
| Thay ID, trùng hoặc xóa giữa hai bước | Đổi ID trên URL/body. Tạo mã mới từ phiên thứ hai sau khi form đã xác nhận. Xóa bản ghi khác sau xác nhận rồi bấm lưu. | ID trong form sai trả `404`; đổi URL sang khách cùng chủ với form cũ trả `409`. Trùng mới trả `422`, bản ghi bị xóa trả `404`. SQL xác nhận giữ nguyên mục tiêu khi có xung đột và không tạo bản ghi thay thế. |
| Phiên và CSRF | Gọi GET/POST/PUT không có phiên, thử Admin, sau logout, sau khóa, thiếu CSRF và thêm `user_id` giả. | `403` có lý do theo hợp đồng. Khách khác chủ và ID không tồn tại có cùng `404`. Hai User có mã giống nhau chỉ thấy khách của mình. Đối chiếu SQL nguyên vẹn sau các ca đổi chủ. |
| Trình duyệt | Đi từ No6 và No9, làm gián đoạn GET, thử lại, xóa mã rồi nhập lại, đưa thẻ HTML vào ghi chú, bấm Sửa lại, bấm Cập nhật hai lần và tải lại trang. | Thấy tải/lỗi/thử lại, đủ 7 ô, lời báo lỗi nằm ở ô mã, nội dung được hiện như văn bản, hoàn tất về Home. F5 lấy ghi chú mới từ DB. ID của User khác quay về No6. |
| Đổi phiên trên trình duyệt | Giữ phản hồi GET No8 của User 1 đang chờ trong Chrome, dùng tab thứ hai đăng xuất và đăng nhập User 2 rồi thả phản hồi cũ. | Tab đầu bỏ phản hồi User 1. Mở ID 25 với User 2 trả đúng khách của User 2 dù hai khách cùng mã. SQL của cả hai User giữ nguyên trong ca này. |
| Mất phản hồi sau khi MySQL đã lưu | Chặn phản hồi PUT `200` đã tới trình duyệt, tạo lỗi mạng rồi bấm Cập nhật lại. Kiểm thêm ca gửi lại form cũ sau một chỉnh sửa mới hơn bằng suite PHP. | Vue giữ bước xác nhận để thử lại. PHP trả cùng biên nhận, SQL giữ nguyên cả khi đã có chỉnh sửa mới hơn. |
| Hồi quy No7 | Dùng form Thêm khách, để trống mã, đi qua xác nhận rồi lưu. | No7 tự sinh mã `KH` và thêm đúng một khách. Ở bước xác nhận số dòng vẫn giữ nguyên. |

Trích log HTTP và đối chiếu SQL từ suite. Thời điểm chuyển đổi bên dưới là dữ liệu của lượt chạy thử.

```text
GET foreign and missing IDs                         → 404, identical JSON
PUT without CSRF                                    → 403 invalid_csrf
POST confirm note-only                              → 200, customers row unchanged
PUT note-only + supplied owner                      → 200, only session owner's note updated
PUT same form again                                 → 200, same receipt and SQL row
PUT old saved form after a newer edit                → 200, newer note stays intact
PUT after second session claims confirmed code     → 422 errors.code, SQL unchanged
PUT after candidate deleted                         → 404, row stays absent
PUT after logout / POST after lock                  → 403 session_required

customer_type / converted_at:
2 / 2026-01-04 09:00:00 → 1 / NULL → 2 / 2026-12-23 16:03:13
created: 2026-01-03 08:00:00; next_contact_at: 2026-12-01 10:00:00
orders: 1, customer_activities: 1, all selected child rows identical
```

## Lệnh chạy

- Lint toàn bộ PHP trong `final-api` và `tests/php` bằng `php -l` → **31/31 tệp**.
- `php tests/php/helpers.php` → **39/39 ca**. Hai suite hiện có `tests/php/customer_activity.php` và `tests/php/customer_activity_model.php` chạy thành công.
- `php final-api/tests/customer_edit_test.php` → **46/46 kiểm tra HTTP/SQL**. Chạy từ CLI trong bản sao dùng DB thử riêng, với `CRM_RUN_DB_TESTS=1`, `CRM_TEST_DB_MARKER` trùng cột `marker` của hàng `id=1` trong `crm_test_marker`, và `CRM_TEST_BASE_URL=http://127.0.0.1:18033/app/controller`. PHP server trỏ cùng bản sao và cùng DB thử với CLI. Suite tự dọn tài khoản, khách, đơn và lịch sử của lần chạy.
- Trong `final-frontend`, `npm ci`, `node --test --test-forbid-only "tests/**/*.test.js"` → **179/179 test**, và `npm run build` thành công.
- Chrome → **10/10 ca** trên Vue → PHP → MySQL thật. DevTools tạo lỗi tải, trì hoãn phản hồi GET khi đổi phiên và ngắt phản hồi PUT sau khi DB đã lưu.

**Điều kiện đóng** Uyên review, CI xanh trên SHA cuối của PR và ghép vào `main`. Kịch bản KT-04 về xóa dữ liệu thuộc luồng xóa của T4, ngoài No8.
