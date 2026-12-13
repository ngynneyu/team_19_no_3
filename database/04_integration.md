# Nghiệm thu SQL T2 · [#4](https://github.com/ngynneyu/team_19_no_3/issues/4)

Chạy theo [README](README.md) từ DB trống. Dữ liệu gốc tại [7901ea4](https://github.com/ngynneyu/team_19_no_3/tree/7901ea4/database) gồm [01 của Hưng](01_admins_users.sql), [02 của Vinh](02_customers.sql) và [03 của Uyên](03_orders_activities.sql). [Test 04](tests/04_integration.test.sql) bổ sung kiểm tra tích hợp. Các số dưới đây dùng cho bộ mẫu chưa chỉnh sửa.

## Tài khoản cho #6 và số dòng

Có 1 admin, 4 user, 48 khách, 96 đơn và 48 lượt chăm sóc. Admin độc lập với dữ liệu khách. Dùng mật khẩu demo ghi ở đầu tệp 01. Không đưa mật khẩu hoặc hash vào log. Kết quả SELECT chỉ xác nhận dữ liệu tài khoản. #6 kiểm tra đăng nhập thực tế theo [ghi chú giảng viên](../docs/requirements/lecturer-note.md).

| Tài khoản | ID | Trạng thái | Khách | Đơn | Chăm sóc |
|---|---:|---|---:|---:|---:|
| admin001 | 1 | actived_flag = 1 | — | — | — |
| user01@example.test | 1 | 1 hoạt động | 24 | 48 | 24 |
| user02@example.test | 2 | 1 hoạt động | 24 | 48 | 24 |
| user03.pending@example.test | 3 | 0 chưa kích hoạt | 0 | 0 | 0 |
| user04.locked@example.test | 4 | 2 khóa | 0 | 0 | 0 |

## Tìm kiếm và demo cho #8, #9, #10

Chạy cùng bộ lọc dưới từng tài khoản hoạt động. So sánh trước phân trang. No6 tìm theo mã, tên, email hoặc điện thoại, sắp ID giảm dần. No11 kết hợp khách (mã hoặc tên) với sản phẩm, sắp ngày đặt rồi ID giảm dần. Luôn ghép theo cả user_id và ID khách.

| Màn và dữ liệu nhập | User 1 | User 2 |
|---|---|---|
| No6 bỏ trống | 24 khách ID 24 → 1 | 24 khách ID 48 → 25 |
| No6 thử riêng KH00001, customer001@example.test, 0900000001 | ID 1 | ID 25 |
| No6 Đặng | ID 3 | ID 27 |
| No6 KH00002 | ID 2, 0 đơn | ID 26, 0 đơn |
| No6 KH-KHONG-CO-04 | 0 | 0 |
| No11 bỏ trống | 48 đơn ID 48 → 1 | 48 đơn ID 96 → 49 |
| No11 khách KH00001 | ID 4 → 1 | ID 52 → 49 |
| No11 khách Nguyễn Văn An | 4 đơn | 0 |
| No11 sản phẩm Cà phê | 12 đơn | 12 đơn |
| No11 KH00001 và Cà phê | DH000001, ID 1 | DH000001, ID 49 |
| No11 khách KH00002 hoặc thử riêng sản phẩm SP-KHONG-CO-13 | 0 | 0 |

Để demo, mở KH00001 lần lượt ở hai user. Mỗi khách có 2 lịch sử (ID 1–2 và 25–26), 4 đơn cùng ngày, trong đó 1 đơn hủy. No6 chỉ tính 3 đơn, doanh thu 780.000 đồng. Với user 1, truy vấn có điều kiện chủ sở hữu cho khách 25 hoặc đơn 49 trả 0 dòng. Kiểm tra chiều ngược lại với user 2 và ID 1. Cần kiểm thử riêng quyền phía server khi ghép API.

## Tiền đối chiếu cho mỗi user hoạt động (đồng)

| Trạng thái | Đơn | Thành tiền gốc | Doanh thu | Đã thu | Còn phải thu |
|---|---:|---:|---:|---:|---:|
| 1 chưa thu | 12 | 3.600.000 | 3.600.000 | 0 | 3.600.000 |
| 2 thu một phần | 12 | 2.880.000 | 2.880.000 | 1.080.000 | 1.800.000 |
| 3 đã thu đủ | 12 | 2.880.000 | 2.880.000 | 2.880.000 | 0 |
| 4 đã hủy | 12 | 1.200.000 | 0 | 0 | 0 |
| Tổng | 48 | 10.560.000 | 9.360.000 | 3.960.000 | 5.400.000 |

Test 03 kiểm từng đơn và tổng theo chủ. Test 04 so sánh cả số đơn, thành tiền gốc và tiền thu của 8 nhóm. Đơn hủy vẫn thuộc danh sách, được loại khỏi doanh thu và công nợ.

## Kết quả chạy ngày 13/12/2026

Hai lần import độc lập trên cùng máy, mỗi lần dùng DB trống. Bảng tài khoản, kết quả tìm kiếm và tiền phía trên là kỳ vọng đã khớp trên cả hai hệ quản trị. Bảng dưới trích các kết quả của client.

| Kiểm tra | Kỳ vọng | MySQL 8.4.11 | MariaDB 10.4.32 |
|---|---|---|---|
| Số dòng theo thứ tự admins, users, customers, orders, customer_activities | 1 / 4 / 48 / 96 / 48 | Đạt | Đạt |
| Mỗi user hoạt động | 12 Lead, 12 khách có đơn, 12 tháng, 22 khách có lịch sử | Đạt | Đạt |
| Email NULL / phone NULL mỗi chủ, khách thiếu mọi liên hệ toàn DB | 3 / 6 / 0 | 3 / 6 / 0 | 3 / 6 / 0 |
| Mồ côi hoặc sai chủ | 0 | 0 | 0 |
| 02 · trùng bị chặn, khác chủ được phép, FK sai, liên hệ rỗng, dòng thử còn lại | 3 2 1 3 0 | 3 2 1 3 0 | 3 2 1 3 0 |
| 03 · FK, trùng, CHECK, chặn xóa, No11 | PASS 6 1 5 1 15 | PASS 6 1 5 1 15 | PASS 6 1 5 1 15 |
| 04 · 5 PK + 7 UNIQUE, FK, No6, nhóm tiền | PASS 12 5 14 8 | PASS 12 5 14 8 | PASS 12 5 14 8 |

Thử thêm trong hai transaction riêng trên mỗi hệ quản trị. Chuyển lịch sử ID 1 sang khách 2 cùng chủ và đổi đơn hủy ID 4 sang đơn giá 51.000, thành tiền 102.000. Test 04 báo lỗi 1644 đúng từng ca. Sau khi hủy thay đổi, test 04 chạy lại đạt trên cả hai DB.

## Xác nhận độc lập

| Người chạy | Phiên bản và ngày DB | Mã nguồn và kết quả |
|---|---|---|
| Máy triển khai #4 | MySQL 8.4.11 và MariaDB 10.4.32, 13/12/2026 | 7901ea4 kèm test 04 trong bản sửa này, kết quả ở trên |
| Hưng | Chờ chạy | Ghi SHA, kết quả 02–04 và liên kết minh chứng |
| Vinh | Chờ chạy | Ghi SHA, kết quả 02–04 và liên kết minh chứng |

Giữ #4 mở đến khi có kết quả độc lập, Hưng review và PR được ghép vào main.
