# Bàn giao #13 · Đơn hàng và chăm sóc

No13 dùng `orders.edit_version` để phát hiện biểu mẫu cũ. Nếu bảng orders đã tồn tại, xem [nâng cấp 040](README.md#no13) trước khi chạy API.

[CV-T2-11](https://github.com/ngynneyu/team_19_no_3/issues/13) cung cấp dữ liệu cho [bộ SQL #4](https://github.com/ngynneyu/team_19_no_3/issues/4) và [tìm đơn #9](https://github.com/ngynneyu/team_19_no_3/issues/9). Đối chiếu [cột và kiểu dữ liệu](../docs/requirements/No3_quan_ly_khach_hang_crm.md#L89-L118), [phân công](../docs/requirements/assigne_list.md#L133-L163) và [hợp đồng API T2](../docs/design/api-t2.md).

## Chạy từ DB thử trống

Mở MySQL client từ thư mục gốc repo bằng `mysql --default-character-set=utf8mb4 -u root -p`. Đã kiểm tra trên MySQL 8.4.11 và MariaDB 10.4.32 (XAMPP). Cần quyền tạo routine và client hỗ trợ DELIMITER. Kiểm tra kết quả có dòng PASS và không có ERROR vì client có thể tiếp tục chạy sau lỗi trong SOURCE. Chọn tên DB thử mới nếu tên dưới đây đã tồn tại. Dừng khi có lỗi.

```sql
SELECT VERSION(), CURRENT_DATE;
CREATE DATABASE cv_t2_11_demo CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE cv_t2_11_demo;
SOURCE database/01_admins_users.sql
SOURCE database/02_customers.sql
SOURCE database/tests/02_customers.test.sql
SOURCE database/03_orders_activities.sql
SOURCE database/tests/03_orders_activities.test.sql
```

Nếu đã nạp bản 03 cũ, hãy dùng DB thử mới để kiểm tra giới hạn thành tiền. `CREATE TABLE IF NOT EXISTS` không cập nhật CHECK trên bảng đã tồn tại.

Để kiểm tra chạy lại, chỉ nạp lại 03 và test 03 trong cùng tháng. So sánh kết quả `CHECKSUM TABLE customers, orders, customer_activities;` trước và sau. Tệp 01 yêu cầu DB trống. Nếu sang tháng khác, tạo DB thử mới để 02 và 03 dùng cùng kỳ 12 tháng.

## Dữ liệu và quan hệ

- [Mẫu khách #12](02_customers.md) có hai user hoạt động 1 và 2. Các khách ID lẻ 1–23 và 25–47 có đơn. 24 Lead ID chẵn giữ nguyên, không có đơn. Tệp 03 xác nhận ID, mã, chủ, loại, tháng tạo, chuyển đổi và hẹn trước khi nạp.
- Tệp 03 bổ sung khóa duy nhất (user_id, id) trên customers nếu thiếu. Cả hai bảng con có FK tới users và FK ghép (user_id, customer_id) tới customers. Xóa khách có bất kỳ đơn nào bị chặn, kể cả khi chỉ còn đơn hủy. Xóa khách không có đơn sẽ xóa kèm lịch sử.
- Mỗi user có mã DH000001–DH000048. ID đơn của user 1 là 1–48, user 2 là 49–96. Mỗi khách có đơn nhận bốn đơn cùng ngày chuyển đổi. Đơn hủy vẫn hiện trong danh sách, loại khỏi doanh thu.
- Mỗi user có 18 khách có hẹn và 4 khách không hẹn có lịch sử. Hai khách đầu tiên có hẹn được thêm một lần chăm sóc cũ. Hai khách còn lại chưa có lịch sử. Lần mới nhất khớp customers.next_contact_at, kể cả NULL. Ngày hẹn do 02 đặt vào ngày 15 nên số hẹn đến hạn thay đổi theo ngày chạy.
- DDL chạy trước transaction ghi mẫu. Nạp lại bỏ qua định danh trùng khớp, giữ nguyên nội dung đã có. Khi ID hoặc mã đụng bản ghi khác, MySQL báo lỗi và rollback cả hai phần dữ liệu mẫu. DDL đã chạy vẫn còn. Các ca ghi trong test dùng transaction riêng và rollback.

| Sản phẩm | SL × đơn giá (đ) | Trạng thái | Thành tiền (đ) | Đã thu (đ) |
|---|---:|---|---:|---:|
| Cà phê rang | 2 × 120000 | 3 · Đã thanh toán | 240000 | 240000 |
| Trà sen | 3 × 80000 | 2 · Một phần | 240000 | 90000 |
| Bình giữ nhiệt | 1 × 300000 | 1 · Chưa thanh toán | 300000 | 0 |
| Sổ tay | 2 × 50000 | 4 · Đã hủy | 100000 | 0 |

## Truy vấn đối chiếu No11 cho #9

Thay @uid lần lượt bằng 1 và 2. Chuỗi rỗng bỏ qua điều kiện tương ứng. Trong API, lấy chủ dữ liệu từ phiên đăng nhập. Số dòng của truy vấn là total trong phạm vi user đó.

```sql
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
SET @uid = 1, @customer = 'KH00001', @product = 'Cà phê';
SELECT o.id, o.order_code, c.code AS customer_code, c.name AS customer_name,
       o.order_date, o.product_name, o.quantity, o.unit_price, o.total_amount,
       o.payment_status, o.paid_amount
FROM orders o
JOIN customers c ON c.user_id = o.user_id AND c.id = o.customer_id
WHERE o.user_id = @uid
  AND (@customer = '' OR c.code LIKE CONCAT('%', @customer, '%')
                      OR c.name LIKE CONCAT('%', @customer, '%'))
  AND (@product = '' OR o.product_name LIKE CONCAT('%', @product, '%'))
ORDER BY o.order_date DESC, o.id DESC;
```

| Khách | Sản phẩm | User 1 | User 2 |
|---|---|---|---|
| Trống | Trống | 48 dòng, ID 48 → 1 | 48 dòng, ID 96 → 49 |
| KH00001 | Trống | Nguyễn Văn An, ID 4 → 1 | Nguyễn Hải An, ID 52 → 49 |
| Nguyễn Văn An | Trống | 4 dòng | 0 dòng |
| Trống | Cà phê | 12 dòng | 12 dòng |
| KH00001 | Cà phê | DH000001, ID 1 | DH000001, ID 49 |
| KH00002 | Trống | 0 dòng | 0 dòng |
| Trống | SP-KHONG-CO-13 | 0 dòng | 0 dòng |

### Kiểm tra thứ tự khi ngày và ID khác chiều

Ngoài 14 ca trên, test 03 dựng thêm một ca trong truy vấn cho user 1. Hai đơn ID 1 và 2 có cùng ngày, mới hơn đơn ID 3 một ngày. Cả 15 ca dùng chung biểu thức sắp xếp. Kết quả đúng là `2,1,3`. Chỉ dùng ID giảm dần cho `3,2,1`, còn ưu tiên ngày nhưng dùng ID tăng dần cho `1,2,3`. Cả hai bản thử sai đều bị test từ chối trên hai hệ quản trị. Ngày giả lập chỉ tồn tại trong truy vấn, dữ liệu mẫu giữ nguyên.

## Kết quả trên MySQL 8.4.11 và MariaDB 10.4.32 ngày 13/12/2026

Chạy [test 03](tests/03_orders_activities.test.sql) trên DB thử mới sau 01 và 02. Test dùng REGEXP với utf8mb4_bin để phân biệt DH và dh, đồng thời bắt mã lỗi CHECK 3819 của MySQL và 4025 của MariaDB. Bảng dưới ghi kết quả chung trên cả hai hệ quản trị. Các số tiền tính bằng đồng. Chỉ dùng dữ liệu giả lập.

| Phép kiểm | Mong đợi | Thực tế |
|---|---|---|
| Đơn và lịch sử toàn bộ | 96 và 48 | 96 và 48 |
| Đơn mỗi user | 48 đơn, 12 tháng, 4 đơn cùng ngày mỗi tháng | Đúng cả hai user |
| Chăm sóc mỗi user | 24 lượt, 22 khách, 5 hình thức | Đúng cả hai user |
| Doanh thu / đã thu / còn nợ mỗi user | 9.360.000 / 3.960.000 / 5.400.000 | Đúng cả hai user |
| Sai chủ, mồ côi, sai tiền hoặc hẹn | 0 | 0 |
| Tìm kiếm và thứ tự ID | 7 ca × 2 user và 1 ca ngày khác chiều ID | 15/15 |
| FK / trùng mã / CHECK / chặn xóa | 6 / 1 / 5 / 1 lỗi dự kiến | 6 / 1 / 5 / 1 |
| Xóa khách chỉ có lịch sử rồi rollback | Xóa kèm và khôi phục đủ dòng | Đạt |
| Thành tiền theo No12 và No13 | Chấp nhận 999.999.999.999 đ, từ chối 1.000.000.000.000 đ | Đạt |
| Nạp lại 03 | Ba checksum giữ nguyên | Đạt |

Thử riêng trên DB phụ MySQL 8.4.11, bỏ đơn 96 và đổi chủ thể của lịch sử 1 sang khách 2. Nạp lại bị lỗi 1062 ở khóa chính lịch sử, DB vẫn còn 95 đơn và lịch sử 1 vẫn thuộc khách 2. Thử đổi mã khách 1 sai với mẫu #12, bước kiểm tra đầu vào dừng với lỗi 1644.
