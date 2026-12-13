# Bàn giao SQL và dữ liệu mẫu customers

Phần SQL của [CV-T2-10](https://github.com/ngynneyu/team_19_no_3/issues/12) dành cho No6 và để Uyên ghép đơn hàng, chăm sóc tại [#4](https://github.com/ngynneyu/team_19_no_3/issues/4). Schema dùng tên cột theo [đặc tả No.3](../docs/requirements/No3_quan_ly_khach_hang_crm.md#L70-L86). Mã, ngày tạo và ngày cập nhật là `code`, `created`, `updated`. `next_contact_at` là hẹn tiếp theo, còn thời điểm một lần chăm sóc nằm ở `customer_activities.activity_at` thuộc #13.

## Thứ tự import

Từ thư mục gốc repo, mở trình dòng lệnh MySQL với UTF-8 bằng `mysql --default-character-set=utf8mb4 -u root -p`. Chạy trong một database thử mới. Oracle MySQL 8.0.16 trở lên hỗ trợ các ràng buộc `CHECK` trong tệp này.

```sql
CREATE DATABASE cv_t2_10_demo CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE cv_t2_10_demo;
SOURCE database/01_admins_users.sql;
SOURCE database/02_customers.sql;
SOURCE database/tests/02_customers.test.sql;
```

`01_admins_users.sql` tạo User 1 và 2 trước. Sau phần khách, Uyên import SQL `orders` và `customer_activities` của #13. Khi chạy lại `02_customers.sql`, các dòng đã có đúng bộ `id, user_id, code` được bỏ qua và giữ nguyên dữ liệu. Một xung đột với dòng có định danh khác sẽ báo lỗi duy nhất. Các phép thử ghi tạm kết thúc bằng rollback và routine kiểm tra tự được dọn sau khi chạy thành công.

Các tên, email `@example.test` và số điện thoại trong tệp đều do fixture tạo để thử định dạng. Các mốc `created`, `next_contact_at` và `converted_at` được phân bổ từ đầu tháng cách đây 11 tháng đến tháng import. ID và mã được giữ cố định qua các lần import.

## Danh sách dành cho #13

Mỗi giá trị trong bảng là **ID · mã khách**. Cột dành cho đơn mẫu gồm các khách loại `2`. Hai cột giữ không có đơn gồm các Lead loại `1`. Khi ghép, lấy cả `user_id` và `customer_id` từ cột tương ứng. Dùng ngày tạo/chuyển đổi của khách để chọn kỳ đặt đơn phù hợp.

| Tháng lúc import | User 1 · tạo đơn mẫu | User 1 · giữ không có đơn | User 2 · tạo đơn mẫu | User 2 · giữ không có đơn |
| --- | --- | --- | --- | --- |
| −11 tháng | 1 · `KH00001` | 2 · `KH00002` | 25 · `KH00001` | 26 · `KH00002` |
| −10 tháng | 3 · `KH00003` | 4 · `KH00004` | 27 · `KH00003` | 28 · `KH00104` |
| −9 tháng | 5 · `KH00005` | 6 · `KH00006` | 29 · `KH00105` | 30 · `KH00106` |
| −8 tháng | 7 · `KH00007` | 8 · `KH00008` | 31 · `KH00107` | 32 · `KH00108` |
| −7 tháng | 9 · `KH00009` | 10 · `KH00010` | 33 · `KH00109` | 34 · `KH00110` |
| −6 tháng | 11 · `KH00011` | 12 · `KH00012` | 35 · `KH00111` | 36 · `KH00112` |
| −5 tháng | 13 · `KH00013` | 14 · `KH00014` | 37 · `KH00113` | 38 · `KH00114` |
| −4 tháng | 15 · `KH00015` | 16 · `KH00016` | 39 · `KH00115` | 40 · `KH00116` |
| −3 tháng | 17 · `KH00017` | 18 · `KH00018` | 41 · `KH00117` | 42 · `KH00118` |
| −2 tháng | 19 · `KH00019` | 20 · `KH00020` | 43 · `KH00119` | 44 · `KH00120` |
| −1 tháng | 21 · `KH00021` | 22 · `KH00022` | 45 · `KH00121` | 46 · `KH00122` |
| Tháng import | 23 · `KH00023` | 24 · `KH00024` | 47 · `KH00123` | 48 · `KH00124` |

Sau khi #13 được nạp, kiểm tra nhóm không có đơn với `LEFT JOIN` theo cả chủ dữ liệu và ID khách. Nếu đã tạo ít nhất một đơn cho mỗi khách trong hai cột tạo đơn mẫu, kết quả có 24 khách với `order_count > 0` và 24 khách với `order_count = 0`.

```sql
SELECT c.user_id, c.id, c.code, COUNT(o.id) AS order_count
FROM customers AS c
LEFT JOIN orders AS o ON o.user_id = c.user_id AND o.customer_id = c.id
WHERE c.user_id IN (1, 2) AND c.id BETWEEN 1 AND 48
GROUP BY c.user_id, c.id, c.code
ORDER BY c.user_id, c.id;
```

## Kết quả mong đợi

| Phép thử | Kết quả |
| --- | --- |
| Số khách và khoảng ngày | 24 khách mỗi user, gồm 12 Lead và 12 Khách hàng. Hai dòng mỗi tháng trong 12 tháng liên tiếp. |
| Liên hệ | Mỗi khách có ít nhất một liên hệ theo [đặc tả No3](../docs/requirements/No3_quan_ly_khach_hang_crm.md#L731). Mỗi user có 3 email NULL và 6 số điện thoại NULL. Email còn lại viết thường, số điện thoại có 10 chữ số. |
| Quan hệ chủ dữ liệu | 0 khách mồ côi. Thử thêm khách với chủ không tồn tại bị từ chối bằng mã 1452. |
| Trùng trong cùng user | Ba lần chèn thử riêng cho mã, email và số điện thoại đều bị từ chối bằng mã 1062 (`Duplicate entry`). |
| Trùng chéo | Có sẵn ba cặp ID 1/25, 2/26, 3/27 dùng chung mã, email và số điện thoại. Hai lần chèn thử ở hai user với cùng bộ liên hệ đều được chấp nhận trước rollback. |
| Chuỗi liên hệ rỗng | Ba lần chèn chuỗi rỗng vào email, điện thoại và liên kết bị từ chối. |
| Tìm kiếm [No6](https://github.com/ngynneyu/team_19_no_3/issues/8) bằng `Đặng` | User 1 thấy ID 3, `KH00003`, Đặng Hoàng Phúc. User 2 thấy ID 27, `KH00003`, Đặng Minh Phúc. |
| Sau kiểm thử | 0 dòng thử còn lại, giữ đủ 48 khách. |

## Kết quả thực tế ngày 13/12/2026

Import `01_admins_users.sql` rồi `02_customers.sql` trên MySQL **8.4.13** trong database thử mới. Toàn bộ kết quả trong bảng trên đều đạt. Chạy lại tệp khách hàng sau khi sửa thử ghi chú của một khách giữ nguyên đủ 48 dòng và giữ ghi chú đã sửa.

Sau [review của Uyên](https://github.com/ngynneyu/team_19_no_3/pull/17#issuecomment-7670216027), ca kiểm thử mới phát hiện đúng hai khách ID 20 và 44 thiếu liên hệ khi chạy với seed cũ. Khi import seed đã sửa, cả hai có email và số khách thiếu cả ba kênh liên hệ là **0**. Kết quả mỗi user là 3 email NULL và 6 số điện thoại NULL. Dùng database thử trống để kiểm tra phiên bản seed mới vì lần chạy lặp giữ các bản ghi đã import.

Đã đối chiếu cả 48 cặp ID/mã và chủ dữ liệu giữa bảng bàn giao với MySQL. Thử `LEFT JOIN` với bảng đơn tạm trong cùng phiên trả đúng **12 có đơn và 12 không có đơn cho mỗi user**. Kiểm tra với tệp `orders` của #13 sẽ chạy khi Uyên ghép dữ liệu.
