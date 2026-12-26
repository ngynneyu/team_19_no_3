# Nghiệm thu No6 T4 · Lọc, thống kê và xóa khách

**Issue** [#36](https://github.com/ngynneyu/team_19_no_3/issues/36) · **Phụ trách** Vinh · **Review** Uyên.

**Bản kiểm tra** mã nguồn tại `f2a54ca129b67400f95f6dffae5a8c8d7b0144ce`, gốc `e18ba7511d501b7e23479ff44a0c2381793d2834`. SHA cuối và CI được ghi trong mô tả [PR #67](https://github.com/ngynneyu/team_19_no_3/pull/67). Môi trường Windows, PHP 8.6.0, MySQL 8.4.13, Node 26.14.0, Vue 3.5.47, Vite 8.4.1, Chrome headless. Nạp SQL 01 → 02 → 03 vào DB cô lập có khóa ngoại. Hai User seed có 24 khách mỗi người. Các ca ghi sử dụng thêm dữ liệu thử có phạm vi riêng. Khi dùng cả HTTP/PHP và CLI, hai bên xác nhận cùng marker trước khi ghi.

## Đường dẫn và hợp đồng API

- Mở **Khách hàng** trên Home User hoặc `/#customers`. Bản nghiệm thu chạy Vue tại `http://127.0.0.1:18036/#customers` và API tại `http://127.0.0.1:18036/app/controller/customers.php`, cùng hostname. Bản sao test build với `VITE_API_BASE_URL=/app/controller/` và thêm origin test vào cấu hình CORS của bản sao. Cấu hình mặc định của dự án dùng Vue cổng 5173 và PHP cổng 8000.
- Tên khách mở `/#customer?id=<id>`, đường dẫn No9 đang dùng để mở lịch sử. Sửa dùng `/#customers/edit?id=<id>`; thêm dùng `/#customers/new`. Khi ghép #38, chạy lại link tên khách với trang chi tiết hoàn chỉnh.
- GET qua lớp API chung, có cookie phiên. Ví dụ `customers.php?q=KH00001&types%5B%5D=1&types%5B%5D=2&created_from=2026-01-01&needs_care=1&page=1&per_page=10`. Các tham số tùy chọn `q`, `types[]`, `created_from`, `created_to`, `needs_care=1`. Thiếu hoặc trống thì bỏ lọc. `page` mặc định 1, `per_page` mặc định 10, chọn 10 hoặc 20. Đổi trang dùng bộ lọc đã áp dụng. F5 mở lại danh sách mặc định theo phiên hiện tại.
- GET dùng cùng điều kiện để đếm và phân trang. `data` gồm `items`, `total`, `page` đã điều chỉnh nếu vượt trang cuối, `per_page` và `today` theo giờ Việt Nam. `items` gồm `id`, `code`, `name`, `customer_type`, `email`, `phone`, `facebook_url`, `next_contact_at`, `order_count`, `revenue`. Tổng tiền là decimal từ MySQL. Cùng mốc `today` được dùng để lọc và tô đỏ bên Vue.
- DELETE đọc `{"id": 49}` từ JSON. Nút Xóa yêu cầu xác nhận kèm mã và tên. Chọn đồng ý mới lấy CSRF từ `csrf.php` và gửi header `X-CSRF-Token`. PHP kiểm lại User hoạt động và khóa khách trước khi kiểm tra mọi đơn. Nếu không vướng đơn, xóa lịch sử và khách trong cùng giao dịch. Tải lại bộ lọc và số trang sau khi lưu.

```text
HTTP 200 GET với q không khớp
{"success":true,"code":200,"message":"Đã tải danh sách khách hàng.","data":{"items":[],"total":0,"page":1,"per_page":10,"today":"2026-12-25"},"errors":{}}

HTTP 422 GET với created_from > created_to
{"success":false,"code":422,"message":"Vui lòng kiểm tra bộ lọc.","data":null,"errors":{"created_to":"Ngày tạo từ phải trước hoặc bằng Ngày tạo đến."}}

HTTP 409 DELETE với khách có đơn, kể cả chỉ đơn hủy
{"success":false,"code":409,"message":"Khách hàng đã có đơn hàng, không thể xóa.","data":null,"errors":{}}
```

Thiếu phiên, logout và User bị khóa trả `403 session_required`. Admin trả `403 wrong_role`. Thiếu/sai CSRF trả `403 invalid_csrf`. ID khác chủ và ID không tồn tại có cùng phản hồi `404`. Chủ được lấy từ `require_user_auth(db())`, kể cả khi URL hoặc JSON gửi `user_id`.

## Kịch bản và kết quả

| Ca | Cách chạy | Mong đợi và thực tế |
|---|---|---|
| Tìm kiếm T2 trên hai User | Tìm `KH00001`, `Nguyễn`, `customer001@`, `900000001`, từ khóa rỗng và không khớp. | Cả bốn từ khóa có 1 kết quả mỗi User, khớp SQL riêng từng User. Mã `KH00001` tương ứng ID 1 và 25. Từ khóa rỗng có tổng 24. |
| Phân loại, ngày tạo và hẹn | Chọn một hoặc hai loại, một đầu hoặc cùng ngày, đảo ngày và lọc tổ hợp. Dựng bốn hẹn hôm qua, hôm nay 23:59:59, mai 00:00:00 và NULL. | SQL và API giữ hai đầu ngày tạo. Ngày đảo trả `422`. Chrome chỉ tô đỏ hai hẹn đến hạn và chỉ trả hai dòng đó khi bật bộ lọc. |
| Phân trang và liên kết | Mặc định 10, đổi 20, mở trang sau, tải lại trang, kiểm link No8, No9 và Facebook. | Tổng 24, trang 2 ở 20 dòng có 4 khách và bắt đầu STT 21. F5 tải lại mặc định 10. Link No8/No9 gắn đúng ID, Facebook mở tab mới với `rel=noopener`. |
| Số đơn và doanh thu | Dùng khách có đơn 200.000, một đơn hủy và hai lịch sử. So với khách chỉ có đơn hủy và khách không đơn. | Khách đầu có số đơn 1, doanh thu 200.000. Hai khách còn lại có số đơn 0 và doanh thu 0, Vue hiển thị doanh thu 0 bằng dấu `—`. |
| Ràng buộc và rollback | Hủy hộp thoại, thử xóa khách có đơn thường hoặc chỉ đơn hủy, ép lỗi tại DELETE khách sau DELETE lịch sử, rồi thử lại khi bỏ lỗi. Xóa dòng cuối ở trang 2. | Cancel giữ SQL nguyên. Đơn thường và đơn hủy đều chặn xóa. Lỗi giữa giao dịch giữ lại cả khách và lịch sử. Khi xóa được, cả hai biến mất và trang 2 rỗng tự về trang 1. |
| Quyền và trạng thái UI | Gọi HTTP với Guest, Admin, sau logout/sau khóa, thiếu CSRF, đổi ID và chủ. Chrome thử tải, lỗi mạng, thử lại, F5, giữ GET User 1 rồi đổi sang User 2. | Đúng HTTP/lý do như hợp đồng. Khách User khác giữ nguyên. Chrome không hiển thị phản hồi cũ sau khi đổi phiên, User 2 thấy đúng ID 25. |

### Log HTTP và SQL rút gọn

```text
GET/DELETE guest, logout, locked       → HTTP 403 session_required
GET/DELETE Admin                       → HTTP 403 wrong_role
DELETE thiếu CSRF                      → HTTP 403 invalid_csrf
DELETE ID ngoài chủ / không tồn tại    → HTTP 404, cùng JSON
GET ngày đảo                           → HTTP 422 errors.created_to
DELETE khách có đơn                    → HTTP 409, dòng khách và đơn giữ nguyên

MySQL fixture hỗn hợp                  → order_count=1, revenue=200000, hai lịch sử
MySQL lỗi giữa hai DELETE              → khách=1, lịch sử=1 sau rollback
Chrome xác nhận xóa khách chỉ chăm sóc → khách=0, lịch sử=0 sau lưu
Chrome trang 2 còn một dòng → xác nhận → tổng=10, trang=1
```

### Lệnh và phần còn lại

- Lint toàn bộ PHP trong `final-api` và `tests/php` bằng `php -l` → **37/37 tệp**. `php tests/php/helpers.php` → **63/63 ca**.
- `php final-api/tests/customer_list_test.php` → **34/34 ca MySQL**. Chạy CLI trong bản sao trỏ DB thử riêng đã seed 01–03, với `CRM_RUN_DB_TESTS=1` và `CRM_TEST_DB_MARKER` đúng hàng ID 1 của `crm_test_marker`. Ca lỗi dùng trigger tạm trên đúng ID thử. Cấp quyền tạo trigger trên DB thử hoặc cho phép tạo trigger khi binlog bật chỉ trong container thử. Suite dọn trigger và các bản ghi do lần chạy tạo, kể cả khi thất bại.
- Trong `final-frontend`, chạy `npm ci`, `node --test --test-forbid-only "tests/**/*.test.js"` → **192/192 test**, `npm run build` thành công.
- Script nghiệm thu local đạt **15/15 ca HTTP/SQL** và **13/13 ca Chrome → Vue → PHP → MySQL**. Dùng hai User và Admin từ seed để kiểm quyền, thêm fixture riêng cho ca khóa User, mốc hẹn và trang cuối; dùng DevTools giữ GET cũ qua lúc đổi tài khoản.
- Trong `tests`, bộ Playwright đạt **4/4 ca** trên Chrome cài sẵn với Vue `http://127.0.0.1:5173` và PHP `http://127.0.0.1:8000`. Ca mới chọn Lead, qua trang 2 và đổi từ 10 lên 20 dòng. Tổng giữ 12, STT đầu ở trang 2 là 11, đổi 20 dòng thì về trang 1 và ô Lead vẫn được chọn.
- Trước khi đóng #36, Uyên review và kiểm CI trên SHA cuối. Kiểm lại link No9 khi ghép #38.
