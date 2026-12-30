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

**27/12/2026 · [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) · Uyên (C).** [Biên bản và lệnh kiểm lại](../docs/testing/issue-40-uyen/README.md) trên `6475721`, chờ Hưng chốt SHA. Hạn nhóm 03/01/2027.

**DB mới.** Từ gốc clone, trên instance thử riêng, dùng [thứ tự import ở trên](#import-từ-db-thử-trống). Đặt `SET time_zone='+07:00';` và `SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;` trong phiên nhập. Chọn DB trống, đúng tên, FK = 1. Dùng client hỗ trợ SOURCE, DELIMITER và dừng khi có lỗi (MariaDB có `--abort-source-on-error`). Cần quyền tạo DB, CREATE, ALTER, INDEX, REFERENCES, SELECT, INSERT, UPDATE, DELETE, CREATE ROUTINE, ALTER ROUTINE và EXECUTE trên DB thử. Bộ thử đồng thời và rollback dùng thêm TRIGGER và quyền xem các kết nối thử.

1. Nạp 01 → 02 → test 02 → 03 → test 03 → test 04 trong cùng tháng. Test 02 chạy trước bảng con. Ba mốc phải là `3 2 1 3 0`, `cv13 PASS 6 1 5 1 15`, `cv04 PASS 12 5 14 8`. Giữ nguyên 1 Admin, 4 User, 48 khách, 96 đơn và 48 lịch sử trước khi thử T4.
2. So với [#4 / PR #19](https://github.com/ngynneyu/team_19_no_3/pull/19) tại `dd2751b`, [#31 / PR #70](https://github.com/ngynneyu/team_19_no_3/pull/70) thêm `users.session_version INT UNSIGNED NOT NULL DEFAULT 0` ngay trong 01. **Không chạy 031 sau 01 mới.** Seed không đổi. Mật khẩu Admin/User vẫn là VARCHAR(64)/VARCHAR(255). Bản No13 sau #73 còn thêm [orders.edit_version](#no13) ở 03 và migration 040 cho DB cũ.
3. Chạy [SQL chỉ đọc](../docs/testing/issue-40-uyen/reconcile.sql) trong cùng DB. Mỗi chủ có 24 khách, 48 đơn, 24 lịch sử và 12 đơn mỗi trạng thái. Khi không lọc No11 phải có 48 dòng, 36 đơn hợp lệ, 9.360.000 / 3.960.000 / 5.400.000 đồng. Với KH00001 mỗi chủ có 2 lịch sử và 4 đơn, 3 hợp lệ, 780.000 / 330.000 / 450.000 đồng.

```sql
SELECT DATABASE(),@@foreign_key_checks,@@time_zone,NOW(),CURRENT_DATE;
SHOW COLUMNS FROM users LIKE 'session_version';
SELECT id,status,session_version FROM users ORDER BY id;
SET @owner=1,@cid=1,@customer='KH00001',@product='',@states='',@since=NULL,@until=NULL,@size=10,@p=1;
SOURCE docs/testing/issue-40-uyen/reconcile.sql
SET @owner=2,@cid=25;
SOURCE docs/testing/issue-40-uyen/reconcile.sql
SET @customer='',@cid=NULL;
SOURCE docs/testing/issue-40-uyen/reconcile.sql
SET @owner=1;
SOURCE docs/testing/issue-40-uyen/reconcile.sql
```

**DB cũ.** Trên bản sao thử, kiểm tên DB, FK, số dòng và `SHOW COLUMNS FROM users LIKE 'session_version';`. Chỉ khi chưa có cột, chạy **một lần** `SOURCE database/migrations/031_session_version.sql` trước API mới. Không nạp lại 01. Kiểm lại kiểu unsigned, NOT NULL, mặc định 0, các hàng cũ đều nhận 0 và các trường cũ giữ nguyên. Nếu đã có cột nhưng sai cấu trúc, dừng để kiểm tra. [Bộ kiểm nâng cấp](../tests/no40/database.cjs) dùng ba tệp SQL của `dd2751b` trên DB thứ hai và so từng trường trước/sau. `session_version` dùng thu hồi phiên khi khóa, còn `session_marker` giúp client nhận biết phiên đã đổi.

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

### Đối soát #50 từ gốc repo

So với [#4 tại dd2751b](04_integration.md), nền T4 `8bcdaf1` bổ sung `users.session_version` ở 01 và `orders.edit_version` ở 03. Cả hai mặc định 0. Dữ liệu demo và test 02–04 giữ nguyên. [SQL 05](tests/05_reconcile.sql) chỉ đọc năm bảng đã nạp. Dùng phiên riêng, sau khi chạy xong cả ba test ở trên, tránh mọi thao tác ghi trong lúc so với ứng dụng. Đặt đủ bốn biến trong cùng kết nối. Ví dụ chọn 12 tháng của seed vừa nạp, đổi chủ rồi xem riêng tháng trước.

```sql
SET time_zone = '+07:00';
SELECT DATABASE(), VERSION(), @@foreign_key_checks, @@time_zone, CURRENT_DATE;
SET @today_vn = CURRENT_DATE, @owner = 1;
SET @from_ym = DATE_FORMAT(@today_vn - INTERVAL 11 MONTH,'%Y-%m');
SET @to_ym = DATE_FORMAT(@today_vn,'%Y-%m');
SOURCE database/tests/05_reconcile.sql
SET @owner = 2;
SOURCE database/tests/05_reconcile.sql
SET @from_ym = DATE_FORMAT(@today_vn - INTERVAL 1 MONTH,'%Y-%m');
SET @to_ym = @from_ym;
SOURCE database/tests/05_reconcile.sql
```

Dùng `SET @owner=1, @today_vn='2026-12-30', @from_ym='2026-01', @to_ym='2026-12';` để đối soát lại mẫu nạp tháng 12/2026. Nếu DB đã sang tháng khác, chọn đúng kỳ của lần nạp. Khi so với HTTP, dùng ngày thật của server Việt Nam. `params` phải trả `OK`, đúng ID có trong `users`, ngày hợp lệ, kỳ 1–24 tháng tính cả hai đầu và không sau tháng kiểm. `INVALID` đi kèm các tập trống, phải sửa đầu vào. Dừng nếu có lỗi SQL. Mỗi lần `SOURCE` mở và kết thúc một snapshot chỉ đọc, không dùng trong transaction đang ghi.

Ở kỳ 12 tháng gốc mỗi chủ có 48 dòng tại `no11`, 36 đơn hợp lệ, doanh thu 9.360.000, thu 3.960.000, nợ 5.400.000 đồng trên 24 đơn. `months` đủ 12 dòng. Nợ trên Home và No14 tính mọi ngày. Xem [bảng đối chiếu, cách đọc các tập kết quả và lệnh kiểm thử](../docs/testing/issue-50-sql/README.md).

### Chạy lại tự động trên Windows

```powershell
node tests/no50.cjs --sql --upgrade
npm ci --prefix tests
node tests/no50.cjs --integrated --upgrade --checks --t2
```

[Bộ CLI](../tests/no50.cjs) tự khởi tạo MariaDB tạm từ `D:/xampp/mysql/bin` (hoặc `MARIADB_BIN`), không nhận DSN ứng dụng. Cần quyền tạo DB, bảng, chỉ mục và FK, ALTER, tạo/sửa/xóa routine, EXECUTE, SELECT, INSERT, UPDATE, DELETE trên môi trường thử. Riêng 05 chỉ cần SELECT. Giữ FK bật, SQL mode gốc và `utf8mb4_unicode_ci`. Lệnh đầu chạy cả hai lượt nhập từ DB trống và bộ thử SQL, không cần PHP hay npm. Lệnh cuối thêm PHP, Vue, Chromium và T2 trên bản sao hiện tại. `--integrated` yêu cầu cả No11, No14 và Home. Thêm `--upgrade` để kiểm cả đường nâng cấp DB thứ ba từ mốc #4 qua migration 031 và 040. Cần Git có lịch sử T2. MariaDB dùng 33551 khi chỉ chạy SQL và 33550 khi chạy ứng dụng. Với MySQL 8.4 riêng, đặt `MYSQL84_BIN` tới thư mục bin, thêm `--mysql84` (33552). Lệnh `node tests/no50.cjs --sql --upgrade --mysql84 --ci-db` dùng instance tạm ở 13306 để chạy thêm job database qua Git Bash, cần quyền tạo user và cấp quyền trong instance này. Xem các chế độ kiểm và kết quả tại [biên bản](../docs/testing/issue-50-sql/README.md#chay-lai).

Seed demo vẫn là 01–03. Không nạp [dữ liệu thử](../tests/no50/fixtures.cjs) vào DB demo. Bộ chạy dùng transaction cho phép thử ràng buộc và dùng tài khoản có dấu riêng khi phải commit qua HTTP. Khi kết thúc, bộ chạy dọn con trước cha, kiểm số dòng, dừng tiến trình con và xóa thư mục tạm đã xác minh. Không cần chạy SQL dọn thủ công.

## No13

**Cài mới** dùng 03 hiện tại, bỏ qua 040. **DB đã có orders** cần sao lưu, thử trên bản sao và kiểm tra `SELECT DATABASE();` cùng `SHOW COLUMNS FROM orders LIKE 'edit_version';`. Nếu thiếu cột, tạm ngừng ghi đơn và chạy đúng một lần [040](migrations/040_order_edit_version.sql) trước khi bật API mới từ thư mục gốc.

```sql
SOURCE database/migrations/040_order_edit_version.sql
SHOW COLUMNS FROM orders LIKE 'edit_version';
SELECT COUNT(*), MIN(edit_version), MAX(edit_version) FROM orders;
```

Đối chiếu số đơn trước và sau. Giá trị ban đầu đều bằng 0. Nếu đã có cột, kiểm kiểu BIGINT UNSIGNED NOT NULL DEFAULT 0 và bỏ qua lệnh SOURCE. Dừng nếu sai cấu trúc. Không nạp lại 03 trên DB có dữ liệu. 031 cho users là bước độc lập. Biểu mẫu cũ có thể cần sao chép nháp và tải lại sau cập nhật.
