# Đối chiếu 17 mục của [issue #48](https://github.com/ngynneyu/team_19_no_3/issues/48) · 30/12/2026

**Môi trường** Windows / PHP 8.6.0 PDO MySQL / MariaDB 10.4.32 riêng, utf8mb4, +07:00, FK bật / Node 26.14.0 / npm 11.21.3 / Vue 3.5.47 / Vite 8.4.1 / Playwright 1.66.1, Chromium headed 156.0.8078.4. Người chạy: trợ lý lập trình trên máy local.

**Cách vào và chuẩn bị**: ở gốc worktree, chạy các lệnh cuối mô tả. `node tests/no48.cjs --demo` mở môi trường seed riêng; dùng cửa sổ riêng đăng nhập User thử tại `http://127.0.0.1:5173/` → `http://127.0.0.1:5173/#home`, dưới menu. Enter để dọn. [CLI](../../../tests/no48-env.cjs) tạo datadir ngẫu nhiên, so dấu CLI/PHP (kể cả từ chối dấu sai) trước khi ghi, schema `test48` trống; nạp 01 → 02 → test 02 → 03 → test 03 → test 04 cùng ngày. Test tự tạo fixture theo lượt trên DB này, đóng trình duyệt và chỉ dọn instance, tệp, tiến trình của lượt trong `finally`. Không dùng DB ứng dụng. [Hướng dẫn chi tiết](README.md).

## API và đường đi

[Client chung](../../../final-frontend/src/services/api.js) → `GET http://127.0.0.1:8000/app/controller/reminders.php`, credentials cùng hostname, không body, không tham số nghiệp vụ. [PHP](../../../final-api/app/controller/reminders.php) kiểm lại quyền User từng lần, [model](../../../final-api/app/model/reminder.php) đọc nhất quán theo ID phiên. Thời điểm Việt Nam do PHP chụp một lần, `today`, `order_date` dạng `YYYY-MM-DD`, `server_time`, `next_contact_at` dạng `YYYY-MM-DD HH:mm:ss`. ID, số đếm, `days` là số nguyên, `activity_type` = 1–5 hoặc null khi có hẹn nhưng không có lịch sử. Tiền là chuỗi chữ số nguyên đồng. Mỗi mảng 0–10 dòng. Dấu giao diện phiên là chuỗi công khai dùng để so khớp, không phải quyền truy cập; đã che trong minh chứng. Không trả email, ghi chú, nội dung chăm sóc, cookie hay CSRF.

[Ví dụ HTTP thực](http.json) sau bước +D, bỏ khoảng trắng và che dấu phiên:

```json
{"success":true,"code":200,"message":"OK","data":{"today":"2026-12-30","server_time":"2026-12-30 11:18:54","due_count":1,"overdue_count":1,"debt_count":1,"debt":"150000","customers":[{"id":66,"code":"KH00001","name":"Khách thử nghiệm","next_contact_at":"2026-12-29 14:45:23","activity_type":4,"days":1}],"orders":[{"id":109,"order_code":"DH000001","customer_id":66,"customer_name":"Khách thử nghiệm","order_date":"2025-09-30","total_amount":"200000","remaining":"150000"}],"session_marker":"[đã che]"},"errors":{}}
```

```json
{"success":false,"code":403,"message":"Vui lòng đăng nhập lại.","data":null,"errors":{"reason":"session_required"}}
```

Admin: HTTP 403 `wrong_role`, không tự logout phiên khác. Không có trường đầu vào để tạo 422 ở GET này; giữ 422 theo trường tại các API nhập liệu. No6: `#customers?needs_care=1` → GET `customers.php` với `needs_care=1&page=1&per_page=10`. No11 T4: `#orders?payment_status[]=1&payment_status[]=2` → GET `orders.php` với mảng `["1","2"]`, trang 1/10. Tên khách ở cả hai bảng → `#customer?id=66`, mã đơn → `#orders/edit?id=109`. No9 dùng `customer-detail.php?id=66` và `customer_activity.php?customer_id=66`; No13 GET rồi POST `order-edit.php?id=109` với `validate` rồi `update`. Ghi qua UI đều có CSRF.

## Bảng bằng chứng theo mẫu #40 · 17 mục của issue

Số thứ tự theo [issue](https://github.com/ngynneyu/team_19_no_3/issues/48), không phải 17 mục đã nghiệm thu. [SQL](reconcile.sql) nhận `SET @owner=1, @today_vn='2026-12-30';` cùng phiên, chạy lại cho chủ thứ hai và fixture. [Số thực đo và sai lệch](README.md#kt08).

| Ca | Dữ liệu và bước thực hiện | Mong đợi | Thực tế trên Vue, HTTP và DB | Kết quả và minh chứng |
|---|---|---|---|---|
| 01 · Home | Đăng nhập U1/U2, mở đường dẫn mặc định, Home, rồi màn khác | Chỉ User ở Home; tính trên toàn bộ tập theo ngày VN | GET 200, mỗi chủ 18 đến hạn/18 quá hạn, 24 đơn/5.400.000 đ, mỗi bảng 10. Không có GET trên Admin, guest, profile, báo cáo, hash lạ | Đạt local [Home](a-home.png), [App](../../../final-frontend/src/App.vue) |
| 02 · Khách | C: 12 khách, nhiều lịch sử, 2 hẹn trùng, 1 thiếu lịch sử. Bấm tên khách trên hai bảng D | Hẹn rồi ID tăng; lấy hoạt động gần nhất, không nhân bản | ID 54–63; 54 chọn Khác, 55 hiện —. Cả hai link D đến khách 66, No9 GET 200 đúng ID SQL | Đạt [Vue](../../../final-frontend/src/components/Reminders.vue), [No9](d-no9-trung-gio.png) |
| 03 · Nhãn | B: hôm qua 23:59, hôm nay 00:00 và 23:59:59. D: bỏ hẹn | Tính ngày lịch; hôm nay cả khi đã qua giờ; rỗng đúng chữ | Đỏ “Quá hạn 1 ngày”, cam “Hôm nay” hai dòng. D không có hẹn → “Không có khách hàng cần chăm sóc hôm nay.” | Đạt [B](b-hen.png), [ngày PHP](../../../tests/php/reminders.php) |
| 04 · Đơn | A: 48 đơn/chủ, 12 mỗi trạng thái. E: mở mã, mở tên, thanh toán | Chỉ 1/2, ngày đặt cũ trước, số còn = tổng − đã thu | U1 bắt đầu ID 2/3, U2 50/51. SQL 3.600.000 + 1.800.000; không lấy 3/4. E còn 150.000 rồi “Không có đơn hàng còn nợ.” | Đạt [trước](d-home-trung-gio.png), [sau](e-home-thu-du.png) |
| 05a · No6 | A/C: Enter trên Xem tất cả, trang 2, đổi 20, bỏ chọn và tìm; menu, Back, F5 | Tích sẵn, GET đầu có `needs_care=1`, không cần bấm Tìm | A: 18 ID SQL, menu 24; C: GET 200, 10+2 (55,54), 20 cho đủ 12, Back/F5 khôi phục | Đạt [No6](c-no6.png), [hash](../../../final-frontend/tests/reminder-routes.test.js) |
| 05b · No11 | A/C: cùng link, cả hai ô, trang 2/3, 20, Bỏ lọc, menu, Back/F5, Sửa và Xóa | GET 1+2 ngay; so toàn tập ID dù ngược thứ tự | A: 24/48, trang 10+10+4, nợ 5.400.000, bỏ lọc 48. C: 108…97, tổng 1.500.000. Mở No13/108, Back, DELETE CSRF 200 → DB và Home còn 11/1.350.000 | Đạt [seed](no11-seed.png), [trang 1](no11-loc.png), [trang 2](no11-trang-2.png) |
| 06 · Hợp đồng | OPTIONS, POST, GET thêm chủ, ngày, limit, sort và trạng thái giả; làm mất schema tạm cho một GET | CORS có credentials, GET không tin tham số, lỗi JSON không lộ nội bộ | 204, 405 Allow GET; HTTP=code, no-store, `errors` object. GET giả giữ tập SQL theo phiên, 500 thật `data=null` chung, kiểm lại dấu | Đạt [HTTP](http.json), [test client](../../../final-frontend/tests/api.test.js) |
| 07 · Biên | B: ngoài 3 mốc trên có D+1 00:00 và NULL; đổi trình duyệt từ VN sang Los Angeles | Chỉ 3 khách, 1 quá hạn; không đổi theo máy | Cả hai trả 200 và đúng 3/1, kể cả cuối ngày. Timer mount qua giao thừa 1 lần; PHP kiểm tháng, năm và nhuận | Đạt [B](b-hen.png), [timer](../../../final-frontend/tests/session-avatar.test.js) |
| 08 · Tổng | C: 6 × 100.000 chưa thu, 6 × (200.000 − 50.000); XL: thêm giá 0 và tổng lớn | 12/11/12/1.500.000, 10+10 dòng; đúng đến đồng | Hai bảng chỉ 10, nợ hiển thị 1.500.000 thay vì 1.250.000 của 10 đơn. XL 10.002 đơn/9.990.998.990.009.001 đ. B chỉ rỗng nợ; D chỉ rỗng khách; E rỗng cả hai | Đạt [SQL/Vue](README.md#kt08), [XL](../../../tests/no48.cjs); đối chiếu No11 trên cùng DB |
| 09 · KT-06 | No9 thêm A, B, C nhập lùi, D trùng B, −D, +N không hẹn, −N, −B, −A, −C | Các lần mới nhất A/B/B/D/B/N/B/A/C/rỗng | 5 POST + 5 DELETE 200, GET sau mỗi lần. ID 79 thắng 77 cùng giây, N ẩn khách, cuối NULL, không đổi nợ; No9 = Home = SQL | Đạt 10/10 [từng mốc](README.md#kt06), [ảnh](d-home-trung-gio.png) |
| 10 · KT-08 | DE: DH000001 2 × 100.000 thu 50.000, DH000002 đủ 300.000, DH000003 hủy 90.000. Bấm mã rồi lưu đủ | Chỉ đơn 1 còn nợ dù đặt ngoài kỳ. Doanh thu không đổi | No13 GET/validate 200, trước cập nhật DB vẫn thu 50.000. POST update 200, Home hết nợ, No6/9 còn 2 đơn hợp lệ, doanh thu 500.000, đã thu 350.000 → 500.000 | Đạt [xác nhận](e-no13-xac-nhan.png), [No9](e-no9-thu-du.png), [luồng](../../../tests/no48-flows.cjs) |
| 11a · Quyền | Guest, logout, khóa U1 giữa phiên, Admin | 403, đúng reason, không lộ dữ liệu | Ba trường hợp đầu `session_required`, Admin `wrong_role`, không dữ liệu, SQL CRM hai chủ không đổi, đã khôi phục khóa thử | Đạt [F](../../../tests/no48-session.cjs) |
| 11b · Đổi ID | KH00001 ID 1/25, DH000002 ID 2/50. Đổi ID No9/13 ở URL và request; thử ghi không/sai CSRF | Không đọc/ghi chéo | GET/POST chéo 404, UI trở lại No6/11, thiếu/sai CSRF cả hai API 403, so tất cả bản ghi CRM hai chủ trước/sau không đổi | Đạt [KT-02](README.md#kt02) |
| 12a · Phiên | Giữ phản hồi HTTP 200 hoặc 403 thật của A; đăng nhập B ở tab khác rồi thả; đổi Admin, logout, focus, F5, Back | Không hiển thị A dưới tên B hoặc logout nhầm | Chromium hủy cả hai GET cũ; đúng ID B. Logout hai tab → session 401. Focus khi lỗi xác minh ẩn cả header, thử lại đúng chủ; mount test ép trả muộn cả khi đã hủy | Đạt [U2](f-tab-u2.png), [lỗi xác minh](f-session-retry.png) |
| 12b · Lỗi và giao diện | Gây lỗi đường truyền, 503, HTML 403, JSON hỏng, thiếu orders, retry; tên chứa HTML và 5 chiều rộng | Không báo rỗng/0 giả, menu vẫn dùng được, không thực thi HTML | Cảnh báo riêng, 5 lần retry GET 200 dữ liệu thật; tên hiện chữ, 375px có 100 nhãn, không tràn trang | Đạt [503](f-503.png), [mobile](c-mobile.png), [kiểm dữ liệu](../../../final-frontend/tests/reminders.test.js) |
| 13 · Hồi quy | Chạy PHP, client, hash, mount, Chromium, SQL; xem ví dụ và ảnh | Có thể chạy lại, không chỉ build | Chuỗi Vue → PHP → DB thật; phản hồi được giữ, lỗi mạng và timer được thử riêng | [Kết quả](#ket-qua), [runner](../../../tests/no48.cjs) |
| 14 · DB | Thử sai marker trước seed, chạy lại sau lỗi | Sai dấu dừng ghi; dọn cả khi lỗi | Marker lệch bị từ chối, đúng mới nạp, FK 1; thư mục tạm không còn sau chạy | Đạt [CLI](../../../tests/no48-env.cjs) |
| 15 · Lệnh và CI | Lint, helper, npm ci, tests, build, diff; tra Actions theo SHA | Đủ kiểm local; CI phải đúng SHA | [Số ca bên dưới](#ket-qua). Xem CI theo SHA trong PR | Đối chiếu trên GitHub |
| 16 · Biên bản | So với mẫu [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) | Có bằng chứng tái hiện, không thông tin riêng | Bảng này, [biên bản](README.md), [đối chiếu](reconcile.sql), dữ liệu giả; không lưu log thô | Đã ghi |
| 17 · Review | Sau phê duyệt, gỡ phụ thuộc, review, ghép, cập nhật sổ | Hưng xác nhận, có SHA merge và link thật | Chờ Hưng review trước khi ghép | Chờ [bàn giao](README.md), [tiến độ](../../../PROGRESS.md) |

<a id="ket-qua"></a>
## Kết quả

[Lệnh tái hiện](README.md)

| Kiểm tra | Kết quả local |
|---|---|
| PHP lint, helpers, chăm sóc, rollback, mốc ngày | 53/53, 116/116, 29/29, 3/3, 9/9 |
| npm ci ở cả hai thư mục, frontend, Vite | Cài thành công, 337/337, build đạt |
| SQL 02/03/04, T2, Home #48 | 3/3, 5/5, 51/51 |
| No11, No12/13, tích hợp T4 | 87/87, 132/132, 74/74 |

Chạy `php -l` cho final-api và tests/php, `php tests/php/helpers.php`, `customer_activity.php`, `customer_activity_model.php`, `reminders.php` trong tests/php. Trong final-frontend chạy `npm ci`, `node --test --test-forbid-only "tests/**/*.test.js"`, `npm run build`. Tại gốc chạy `npm ci --prefix tests`, `node tests/no48.cjs --t2 --shots`. Lượt đầu thiếu Chromium 1260 có cửa sổ. Đã chạy lại toàn bộ kiểm thử trình duyệt với `PW_EXECUTABLE_PATH` trỏ đến Chromium 1248. Chạy `node tests/no35.cjs` lần lượt trong ba phiên riêng với `NO39=1`, `NO37=1 NO35_IPV4=1`, `NO40=1`. Các lượt đều dọn DB tạm.
