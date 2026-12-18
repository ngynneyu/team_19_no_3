# Khởi tạo dữ liệu CRM cho T2

Bộ SQL [#4](https://github.com/ngynneyu/team_19_no_3/issues/4) gồm năm bảng. Chạy ba tệp gốc theo thứ tự bên dưới. Xem [tài khoản, từ khóa và kết quả nghiệm thu](04_integration.md) và các bảng bàn giao [khách hàng](02_customers.md), [đơn và chăm sóc](03_orders_activities.md).

## Import từ DB thử trống

Mở terminal ở **gốc repo**, dùng tài khoản local có quyền tạo database, bảng và routine. Dùng client hỗ trợ SOURCE và DELIMITER. Đã thử MySQL 8.4.11 và MariaDB 10.4.32. Thay đường dẫn, cổng và user theo máy. Nhập mật khẩu khi được hỏi.

```powershell
mysql --host=127.0.0.1 --port=3306 -u root -p --default-character-set=utf8mb4
# Nếu dùng XAMPP và mysql chưa có trong PATH, dùng lệnh sau thay thế
& 'D:\xampp\mysql\bin\mysql.exe' --host=127.0.0.1 --port=3306 -u root -p --default-character-set=utf8mb4
```

Chọn tên DB mới. Nếu tên đã tồn tại, dừng và đổi tên trong cả hai lệnh. Không chạy trên DB ứng dụng. Tại dấu nhắc mysql, chạy từng dòng.

```sql
SELECT VERSION(), CURRENT_DATE;
CREATE DATABASE crm_t2_04_demo CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE crm_t2_04_demo;
SELECT DATABASE(), @@foreign_key_checks;
SHOW TABLES;
```

Chỉ tiếp tục khi đúng tên DB, kiểm tra FK bằng 1 và danh sách bảng trống. Dừng ngay khi có ERROR vì SOURCE có thể tiếp tục sau lỗi. Test 02 và 03 có ghi thử rồi rollback. Test 04 chỉ đọc dữ liệu và tạo routine kiểm tra.

```sql
SOURCE database/01_admins_users.sql
SOURCE database/02_customers.sql
SOURCE database/tests/02_customers.test.sql
SOURCE database/03_orders_activities.sql
SOURCE database/tests/03_orders_activities.test.sql
SOURCE database/tests/04_integration.test.sql
```

- Sau [test 02](tests/02_customers.test.sql), dòng kết quả cuối là `3 2 1 3 0`. Chạy trước khi tạo bảng con.
- Sau [test 03](tests/03_orders_activities.test.sql), tìm `cv13` với `PASS 6 1 5 1 15`.
- Sau [test 04](tests/04_integration.test.sql), tìm `cv04` với `PASS 12 5 14 8`. Đối chiếu từng user và từng trạng thái trong [bảng nghiệm thu](04_integration.md).

Tệp 01 chèn trực tiếp các ID cố định. Dùng DB mới cho mỗi lần chạy trọn bộ. Nạp 02 và 03 trong cùng tháng theo ngày DB vì dữ liệu trải từ 11 tháng trước đến tháng import. Khi lỗi, ghi lại phiên bản, tên tệp và mã lỗi. Giữ FK bật và giữ nguyên helper PHP. Bảng mẫu announcements nằm ngoài bộ CRM.

## Bàn giao SQL ở T4

- **03/01/2027** · Uyên ghép SQL cập nhật, Hưng tổng hợp bằng chứng của cả nhóm tại [#40](https://github.com/ngynneyu/team_19_no_3/issues/40). Ghi rõ thay đổi so với bộ mẫu T2 và kết quả sau khi nạp từ đầu.

## Phân công

| Bàn giao T2 | Người làm | Người review | Hạn nội bộ |
|---|---|---|---|
| [#11 · admins, users](https://github.com/ngynneyu/team_19_no_3/issues/11) | Hưng | Vinh | 13/12/2026 |
| [#12 · customers](https://github.com/ngynneyu/team_19_no_3/issues/12) | Vinh | Uyên | 13/12/2026 |
| [#13 · orders, customer_activities](https://github.com/ngynneyu/team_19_no_3/issues/13) | Uyên | Hưng | 14/12/2026 |
| [#4 · Tổng hợp, kiểm tra SQL và hướng dẫn import](https://github.com/ngynneyu/team_19_no_3/issues/4) | Uyên | Hưng | 14/12/2026 |

Không dùng database thật hoặc thông tin khách hàng thật làm dữ liệu demo. Không đưa mật khẩu DB/SMTP hoặc bản backup chứa dữ liệu riêng vào repository public.

## Bàn giao SQL ở T5

- **08/01/2027** · Uyên chủ trì [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) sau [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#47](https://github.com/ngynneyu/team_19_no_3/issues/47) và [#48](https://github.com/ngynneyu/team_19_no_3/issues/48). Dùng [ví dụ ba đơn](../PROGRESS.md#ví-dụ-đối-soát-tiền) để so SQL với No6, No9, No11, No14 và Home cho từng user. Vinh tổng hợp hồi quy song song ở [#49](https://github.com/ngynneyu/team_19_no_3/issues/49).
- **09–10/01/2027** · Sau [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) và [#50](https://github.com/ngynneyu/team_19_no_3/issues/50), Vinh chạy lại từ clone sạch tại [#51](https://github.com/ngynneyu/team_19_no_3/issues/51). Hưng cùng nhóm đưa bộ SQL, hướng dẫn và kết quả đã kiểm vào [#52](https://github.com/ngynneyu/team_19_no_3/issues/52).
