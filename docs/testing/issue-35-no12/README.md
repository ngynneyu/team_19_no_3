# [CV-T4-10] No12 · Tạo đơn hàng và chuyển Lead

Bản mô tả PR cho Hưng review [#35](https://github.com/ngynneyu/team_19_no_3/issues/35) · T4 C-BB-03 · KT-02, KT-05. Nhánh `feature/35-create-order` từ `8da7f84e681241d4d774c8b338ea2efd4e7622ff`. Chưa push hay mở PR.

Chạy ngày 23/12/2026 trên `7c3f61131c1533e82002f68a3d1195552f547317` với Playwright 1.62.1 và Chromium 151.0.7922.34. PHP lint 27/27, helpers 49/49, Node 39/39, npm ci và build thành công, tích hợp 69/69. Log chỉ áp dụng cho SHA ghi trong tệp.

## Tệp thay đổi

- `final-api/app/` gồm `controller/order-create.php`, `controller/order-input.php`, `model/order.php`.
- `final-frontend/src/` gồm `App.vue`, `services/api.js`, `services/routes.js`, `components/OrderList.vue`, `components/OrderCreate.vue`, `components/OrderForm.vue`.
- Kiểm thử ở `final-frontend/tests/api.test.js`, `final-frontend/tests/session-avatar.test.js`, `tests/php/helpers.php`, `tests/no35.cjs`. Bàn giao ở `PROGRESS.md` và `docs/testing/issue-35-no12/{README.md,http-sql.txt}`.

## Luồng và bàn giao

- Từ [No11](http://localhost:5173/#orders) bấm **Tạo đơn hàng** để vào `#orders/new`. Mặc định hôm nay theo giờ Việt Nam, trạng thái 1. Vinh dùng `#orders/new?customer_id=49` cho #38, thay 49 bằng ID khách. Nếu sai chủ hoặc không tồn tại, GET trả 422, có đường mở form trống. Trang No9 đầy đủ thuộc #38.
- #37 dùng lại `OrderForm.vue` với `v-model` là bản nháp (ID và trạng thái dạng chuỗi), `customers`, `errors` và `preview` là dữ liệu chuẩn hóa khi chỉ đọc. PHP gọi `order_input($body, $ownsCustomer)` với hàm kiểm khách theo chủ. Không có sửa/xóa, báo cáo hoặc thay đổi schema trong PR.
- No12 mục 1.1 và 1.2 đều nêu điều kiện tiền thu. Cách đặt lỗi để Hưng đối chiếu là thiếu hoặc sai kiểu ở ô, so sánh khoảng và trần tổng ở đầu form sau khi các ô hợp lệ. Giới hạn ngày bắt đầu từ 1000-01-01 theo kiểu DATE của DB.

## Hợp đồng

Vue thử ở `http://localhost:5173/`, API ở `http://localhost:18351/app/controller/order-create.php`. Worker thứ hai dùng cổng 18352. Các URL chỉ hoạt động khi chạy test. Dùng cookie phiên và JSON chung.

- GET nhận `customer_id` tùy chọn, trả `customers[{id,code,name}]`, `customer_id`, `today`, `form_id`, `csrf_token`. Phiên giữ tối đa 20 form gần nhất như No7.
- POST có `X-CSRF-Token`, `form_id`, `action` và các trường `customer_id, order_date, product_name, quantity, unit_price, payment_status, paid_amount, note`. `validate` trả 200 với giá trị đã kiểm, không ghi DB. `create` kiểm lại, so với lượt xác nhận và khóa User rồi khách trong transaction. MAX lấy theo mã DH đủ sáu chữ số của User. Khóa phiên PHP giữ qua commit và lưu biên nhận. Gửi lại cùng lượt trả biên nhận cũ. Form khác có thể tạo đơn giống hệt. Nếu tiến trình chết giữa commit và ghi phiên, không có biên nhận bền vững trong DB.
- 403 có `errors.reason` là `session_required`, `wrong_role` hoặc `invalid_csrf`. 409 khi lượt không còn hợp lệ, dữ liệu hợp lệ nhưng khác xác nhận hoặc hết mã. Ví dụ đã ẩn định danh và thông tin phiên.

```json
{"success":true,"code":201,"message":"Bạn đã đăng ký thành công đơn hàng.","data":{"id":98,"order_code":"DH000050"},"errors":{}}
{"success":false,"code":422,"message":"Vui lòng kiểm tra dữ liệu.","data":null,"errors":{"form":"Thành tiền vượt quá giới hạn cho phép."}}
```

## Tái hiện

Windows x64, PHP 8.6.0 (pdo_mysql, mbstring), XAMPP MariaDB 10.4.32, Node 26.14.0, npm 11.21.3. Cần Playwright với Chromium trên máy chạy. Dùng `MARIADB_BIN` nếu khác `D:/xampp/mysql/bin`. Chạy từ gốc repo bằng PowerShell, với Playwright có trong đường tìm module Node hoặc chạy bằng trình khởi chạy Playwright có sẵn.

```powershell
Get-ChildItem final-api,tests/php -Recurse -Filter *.php | ForEach-Object { php -l $_.FullName }
php tests/php/helpers.php
Push-Location final-frontend
npm.cmd ci
node --test --test-forbid-only "tests/**/*.test.js"
npm.cmd run build
Pop-Location
node tests/no35.cjs
# Lệnh tương đương đã dùng với Playwright cài trong skill
# node "$HOME/.codex/skills/playwright-skill/run.js" tests/no35.cjs
```

[CLI](../../../tests/no35.cjs) khởi tạo MariaDB mới ở 127.0.0.1:33355. Hai tiến trình PHP bind IPv6 loopback riêng. CLI so `@@datadir` ngẫu nhiên với cả hai trước khi tạo DB, so lại cùng `test35` trước khi nhập SQL 01 → 02 → 03. Chỉ bản sao app tạm đổi cấu hình DB. Các trigger ép lỗi và giữ khóa chỉ tồn tại trên instance này. Khối finally dừng các tiến trình con và dọn thư mục riêng. Không tắt FK. U1 và U2 là hai User mẫu đang hoạt động, cùng có KH00001. U3 là biệt danh của tài khoản thử thêm với danh sách rỗng.

## Đối chiếu yêu cầu

| Ca trong [log HTTP và SQL](http-sql.txt) | Thao tác và mong đợi | Thực tế |
|---|---|---|
| 1–4 | So marker, tạo Lead bằng No7, mở No11, đổi ID trên URL | Đúng mặc định, ID khác chủ bị chặn |
| 5–14 | Xác nhận, Sửa lại, hiển thị chuỗi HTML như văn bản, nhấp đúp, gửi lại, về Home và tìm trên No11 | Trước/sau validate giữ 0/1/2 dòng. Sau create có đúng DH000049–51. Hủy 90.000 giữ Lead, 2 × 100.000 thu 50.000 chuyển loại dù gửi tổng 1 và chủ khác. Thu đủ 300.000 giữ mốc |
| 15–37 | Thay trường trên POST của Vue, thử thiếu/sai chủ, ngày, ký tự, số nguyên, trạng thái | 422 đúng trường |
| 38–48 | Mốc 200/1.000 ký tự, 100.000 × 0, 1 × 1 tỷ, 1.001 × 999.000.999, 1.000 × 1 tỷ, thu một phần | Đúng trần được nhận. Vượt trần, thiếu, lẻ, 0, bằng/vượt tổng và tổng 0 đều bị chặn |
| 49–57 | SQL thứ tự khách, sửa POST cuối, thiếu CSRF, đổi chủ, xóa sau xác nhận | 422/409/403 đúng ca. U2 có DH000049 riêng thu đủ 200.000. Không có đơn mồ côi |
| 58–61 | Ép lỗi INSERT và UPDATE, tạo hai đơn giống nhau từ hai phiên độc lập, lưu đúng trần | Hai lần 500 đều còn Lead, NULL và 0 đơn. PROCESSLIST ghi hai kết nối đồng thời, DH000052 và DH000053 thu 0. DB lưu 999.999.999.999 |
| 62–69 | Gọi thẳng GET/POST khi thiếu phiên, Admin, logout, bị khóa. F5, đứt mạng, mất phản hồi sau ghi, giữ phản hồi cũ khi đăng nhập U3 | 403 đúng lý do. Thử lại ghi đúng một dòng. U3 không thấy dữ liệu U1 |

Các ca thao tác màn hình dùng Chromium. Các ca gọi thẳng PHP dùng HTTP trong context trình duyệt, bao gồm hai phiên độc lập cho KT-05. SQL đối chiếu qua CLI. Chưa chạy MySQL riêng, chưa ghép giao diện #38 hoặc #37. Nhánh gốc không có `tests/t4/enabled.txt`. Giữ nguyên workflow, không khôi phục #55. Cần kiểm GitHub Actions trên HEAD đã push, gắn link PR thật vào PROGRESS và có Hưng review trước khi đóng issue.
