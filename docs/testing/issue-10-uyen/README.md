# Issue #10 · Biên bản kiểm thử và kịch bản demo của Uyên (C)

Ngày 16/12/2026 · [CV-T2-08](https://github.com/ngynneyu/team_19_no_3/issues/10) · [main tại 089fee5](https://github.com/ngynneyu/team_19_no_3/tree/089fee550f6e2b7d9b0584beb31ef046cfc9054a)

**Kết quả trên một máy** — Đạt phần SQL, tìm đơn No11 và review chéo tìm khách No6 của Vinh. Codex thực hiện kiểm thử tự động cho Nguyễn Tố Uyên trên bản clone sạch. Chưa có xác nhận review của Hưng hay xác nhận demo trực tiếp với nhóm.

## 1. Dựng bản ghép và đối chiếu SQL

- Dùng MariaDB 10.4.32 riêng trên loopback. Nạp DB mới `final_course` cho PDO mặc định. Chạy lại độc lập trên `crm_t2_10_check` để lưu [log SQL](sql.txt) có số bảng trước import bằng 0 và FK bật. Hai lượt cho cùng số liệu. Luôn dùng DB thử mới theo [hướng dẫn import](https://github.com/ngynneyu/team_19_no_3/blob/089fee550f6e2b7d9b0584beb31ef046cfc9054a/database/README.md).
- Thứ tự SOURCE trong thư mục database là `01_admins_users.sql` → `02_customers.sql` → `tests/02_customers.test.sql` → `03_orders_activities.sql` → `tests/03_orders_activities.test.sql` → `tests/04_integration.test.sql`. Kết quả khớp lần lượt `3 2 1 3 0`, `PASS 6 1 5 1 15` và `PASS 12 5 14 8`.
- [Kiểm tra mã](checks.txt) đạt lint 17/17 tệp PHP, 12 ca helper PHP, 25/25 test frontend và `npm run build`. PHP 8.6.0, Node 26.14.0, npm 11.21.3, Vue 3.5.47.
- Từ gốc clone chạy `php -S localhost:18110 -t final-api`. Trong terminal PowerShell khác, vào `final-frontend`, chạy `npm ci`, đặt `$env:VITE_API_BASE_URL='http://localhost:18110/app/controller/'` rồi chạy `npm run dev`. Mở http://localhost:5173. Chrome chạy Vue gọi controller PHP thật.

| Phạm vi | Mong đợi theo [mẫu #4](https://github.com/ngynneyu/team_19_no_3/blob/089fee550f6e2b7d9b0584beb31ef046cfc9054a/database/04_integration.md) | Thực tế |
|---|---|---|
| Toàn DB | 1 admin, 4 user, 48 khách, 96 đơn, 48 lượt chăm sóc | 1 / 4 / 48 / 96 / 48 |
| User 1 và 2, mỗi người | 24 khách, 48 đơn, 24 lượt chăm sóc | 24 / 48 / 24 |
| User 3 và 4, mỗi người | 0 khách, 0 đơn, 0 lượt chăm sóc | 0 / 0 / 0 |

## 2. Demo No11 từ Home User

Mở hai phiên trình duyệt độc lập cho user 1 và 2 theo tệp 01. Sau đăng nhập chọn **Đơn hàng**. Xóa cả hai ô trước mỗi dòng, nhập đúng bộ lọc rồi bấm **Tìm kiếm**. Đọc số dòng và tên khách trên Vue. ID nội bộ lấy từ phản hồi API.

| Khách hàng | Sản phẩm | Mong đợi U1 / U2 | Thực tế U1 / U2 |
|---|---|---|---|
| Trống | Trống | 48 / 48 | ID 48 → 1 / 96 → 49 |
| KH00001 | Trống | 4 / 4 | [4 → 1](u1-orders-1.png) / [52 → 49](u2-orders-1.png) |
| Nguyễn Văn An | Trống | 4 / 0 | 4 / 0 |
| Trống | Cà phê | 12 / 12 | [12](u1-orders-3.png) / [12](u2-orders-3.png) |
| KH00001 | Cà phê | 1 / 1 | [ID 1](u1-orders-4.png) / [ID 49](u2-orders-4.png) |
| KH00002 | Trống | 0 / 0 | 0 / 0 |
| Trống | SP-KHONG-CO-13 | 0 / 0 | 0 / 0 |

**Điểm cần chỉ khi demo** — Bộ lọc kết hợp thu hẹp từ 4 đơn của khách và 12 đơn có sản phẩm xuống 1 đơn. Cùng mã DH000001 nhưng user 1 thấy Nguyễn Văn An, user 2 thấy Nguyễn Hải An. Tìm riêng Nguyễn Văn An ở user 2 cho 0 kết quả.

## 3. Review No6 của Vinh và KT-02

Từ Home chọn **Khách hàng**, thử riêng từng từ khóa. Mỗi ô kết quả dưới đây ghi ID mong đợi và thực tế, trừ dòng ghi số lượng.

| Từ khóa | U1 dự kiến → thực tế | U2 dự kiến → thực tế |
|---|---|---|
| Trống, số khách | 24 → 24 | 24 → 24 |
| KH00001 | [1 → 1](u1-customers-1.png) | [25 → 25](u2-customers-1.png) |
| Đặng | 3 → 3 | 27 → 27 |
| customer001@example.test | 1 → 1 | 25 → 25 |
| 0900000001 | 1 → 1 | 25 → 25 |
| KH00002 | 2 → 2 | 26 → 26 |
| KH-KHONG-CO-04 | Không có → 0 dòng | Không có → 0 dòng |

[Bảng KT-02](KT-02.tsv) lưu 28 ca theo thứ tự SQL, API và số dòng Vue. Cột ID trống nghĩa là không có kết quả. Đã kiểm tra tên, mã từng dòng trên Vue. Với mỗi ca, giữ nguyên phiên và bộ lọc rồi gửi lại GET tới customers.php hoặc orders.php với `user_id=2` cho user 1 và ngược lại. Cả 28 lần đều trả HTTP 200 và giữ nguyên danh sách ID theo phiên. Ví dụ dùng `orders.php?customer=KH00001&product=Cà%20phê&user_id=2` trong phiên user 1 vẫn chỉ nhận ID 1.

Không ghi nhận lỗi trong các ca trên. Chưa phát sinh bước sửa và thử lại. Hưng phụ trách KT-01 và review phần C. Vinh tổng hợp kết quả ba máy. Nếu main thay đổi trước buổi demo, cần chạy lại trên commit nhóm chọn. Bản ghi này chưa xác nhận T2-02 hay việc nộp cho giảng viên.
