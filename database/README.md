# Database

Chưa tạo database, schema hoặc dữ liệu mẫu trong lần khởi tạo repository.

Khi bắt đầu triển khai theo checkpoint, thống nhất [thiết kế dữ liệu](../docs/database.md), tạo SQL và dữ liệu giả lập dùng chung để mỗi thành viên chạy độc lập. T2 cần SQL đủ cho login và tìm kiếm khách hàng/đơn hàng cơ bản; T4/T5 cập nhật cộng dồn.

| Bàn giao T2 | Người làm | Người review | Hạn nội bộ |
|---|---|---|---|
| [#11 · admins, users](https://github.com/ngynneyu/team_19_no_3/issues/11) | Hưng | Vinh | 13/12/2026 |
| [#12 · customers](https://github.com/ngynneyu/team_19_no_3/issues/12) | Vinh | Uyên | 13/12/2026 |
| [#13 · orders, customer_activities](https://github.com/ngynneyu/team_19_no_3/issues/13) | Uyên | Hưng | 14/12/2026 |
| [#4 · Tổng hợp, kiểm tra SQL và hướng dẫn import](https://github.com/ngynneyu/team_19_no_3/issues/4) | Uyên | Hưng | 14/12/2026 |

Thứ tự import là tài khoản → khách → đơn và chăm sóc. Mỗi phần bàn giao gồm SQL, số dòng mẫu mong đợi và kết quả kiểm tra. Cả nhóm thống nhất ID mẫu trước, có thể soạn SQL song song. #4 nghiệm thu sau khi nhận đủ ba phần và môi trường DB được xác nhận ở #3. Khi có SQL thật, bổ sung tên tệp và lệnh chạy tại đây.

Phần khách hàng dùng [02_customers.sql](02_customers.sql) sau [01_admins_users.sql](01_admins_users.sql). Xem [lệnh import, nghiệm thu và danh sách ID/mã bàn giao](02_customers.md) trước khi ghép SQL đơn hàng và chăm sóc.

Sau phần khách hàng, chạy [03_orders_activities.sql](03_orders_activities.sql) và [test #13](tests/03_orders_activities.test.sql). Xem [hướng dẫn import, kết quả kiểm thử và từ khóa cho #9](03_orders_activities.md).

Không dùng database thật hoặc thông tin khách hàng thật làm dữ liệu demo. Không đưa mật khẩu DB/SMTP hoặc bản backup chứa dữ liệu riêng vào repository public.
