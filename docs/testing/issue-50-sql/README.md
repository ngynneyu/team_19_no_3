# #50 · SQL và đối soát CRM cho hai User

**30/12/2026, giờ Việt Nam** · Codex chạy cho Uyên (C) trên `feature/50-sql-reconciliation`. [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) chờ Hưng review. Nền [fb79289](https://github.com/ngynneyu/team_19_no_3/commit/fb79289a0a2fdb4a2237f9020dac7a9dd1cf980f) đã ghép [#78](https://github.com/ngynneyu/team_19_no_3/pull/78) và [#79](https://github.com/ngynneyu/team_19_no_3/pull/79). #40, #47, #48 đã đóng. Giữ nguyên SQL 01–04.

[SQL 05](../../../database/tests/05_reconcile.sql) · [Nhập DB](../../../database/README.md) · [Bộ chạy](../../../tests/no50.cjs) · [Số liệu](samples.jsonl) · [Tiến độ](../../../PROGRESS.md#9-sổ-kiểm-thử)

| Lượt độc lập | Phạm vi |
|---|---|
| [SQL MariaDB](sql.txt) và [SQL MySQL](mysql84.txt) | Mỗi hệ 29/29 nhóm. A3/B3 bằng SQL. MySQL chạy thêm job database trên crm_ci trống |
| [Tích hợp MariaDB](run.txt) và [tích hợp MySQL](main.txt) | Mỗi hệ 58/58 nhóm, T2 5/5. No6–9, No11–14 và Home cùng bản, gồm ghi qua HTTP, chuyển màn trên cùng tab và đổi User |

Mỗi lượt dùng DB mới. Không cộng dồn các lượt. Dấu SHA-256 sau `APP main` nhận diện tệp ứng dụng được sao chép từ thư mục làm việc, gồm sửa đổi sau review. SHA Git kế bên là nền lúc chạy. Vue dùng `http://127.0.0.1:18560/main/`, PHP dùng `http://127.0.0.1:18550/app/controller/` và worker 18555. Trên MySQL dùng lần lượt 18580, 18570, 18575. Chỉ hoạt động lúc chạy.

## Xử lý góp ý PR #78

- [Review đầu](https://github.com/ngynneyu/team_19_no_3/pull/78#pullrequestreview-6559132318) chốt mẫu số 0, đơn 0 đồng, hòa top và tỷ lệ vượt 100%. Kiểm lại API thật trên MySQL 8.4, cả phiên và nhắc việc. Giữ điều kiện `!checkingSession` đã có ở App.vue. `apiMonth` bỏ khoảng trắng biên. `average` so phần dư với phần còn lại, tránh nhân đôi phần dư.
- [Review sau ghép #79](https://github.com/ngynneyu/team_19_no_3/pull/78#pullrequestreview-6559321412) đề nghị giới hạn timer khi lịch chuyển tháng. Chặn khoảng đợi dưới 50 ms và giữ trần 2.147.483.647 ms. [Tiến độ](../../../PROGRESS.md) cập nhật các ghi chú trước ghép.
- Lần chạy #50 đầu trên main mới dừng ở U1 vì bài kiểm Home chờ ISO trên giao diện. Bản đã ghép hiển thị ngày DD-MM-YYYY. [Kiểm Vue](../../../tests/no50/vue.cjs) so đồng thời ngày hiển thị, thuộc tính datetime ISO và giờ hẹn. Chạy lại từ trống sau sửa. Không thay giá trị ngày của API.
- [SQL 05](../../../database/tests/05_reconcile.sql) dùng kỳ do người chạy chọn thay cho suy từ đơn muộn nhất của mọi chủ. [Bộ đọc](../../../tests/no50/read.cjs) kiểm các chuỗi tháng và so chéo KPI. Phép thử cố ý so 500.000 với 500.001 phải báo lệch −1.

<a id="chay-lai"></a>
## Chạy lại

Trên Windows dùng PowerShell 7, Git, PHP CLI 8.6.0 với PDO MySQL, Node 26.14.0, npm 11.21.3, Vue 3.5.47, Vite 8.4.1, Playwright 1.66.1, Chromium headless 161.0.8219.4. PHP server báo 8.6.0 khi đọc dấu qua PDO. Chạy lần lượt từ gốc worktree. Mỗi lệnh `node tests/no50.cjs` sở hữu một instance mới, không chạy đồng thời.

```powershell
node tests/no50.cjs --sql --upgrade
php tests/php/helpers.php
php tests/php/report.php
php tests/php/reminders.php
php tests/php/customer_activity.php
php tests/php/customer_activity_model.php
git ls-files 'final-api/*.php' 'tests/php/*.php' | ForEach-Object { php -l $_ }
npm ci --prefix tests
Push-Location final-frontend
npm ci
node --test --test-forbid-only "tests/**/*.test.js"
npm run build
Pop-Location
node tests/no50.cjs --integrated --upgrade --checks --t2 --shots
# Đặt MYSQL84_BIN trỏ đến thư mục bin của MySQL 8.4 cho Windows
node tests/no50.cjs --sql --mysql84 --upgrade --ci-db
node tests/no50.cjs --integrated --upgrade --checks --t2 --mysql84
```

- PHP lint đạt 57/57, helper 116/116, lịch sử 29/29, rollback 3/3, báo cáo 73/73, nhắc việc 9/9. Node 370/370, build Vue thành công.
- Khi chạy riêng #47 và #48, máy thiếu Chromium có giao diện của Playwright 1.66.1. Đặt `PW_EXECUTABLE_PATH` trỏ đến `chrome-headless-shell.exe` cùng bản rồi chạy lần lượt `node tests/no47.cjs --t2` và `node tests/no48.cjs --t2`. No14 đạt 58/58 nhóm, gồm 28 lượt kiểm thẻ ở 14 độ rộng, biên lịch và tỷ lệ lớn. Home đạt 51/51. Mỗi lượt đạt T2 5/5.
- `--sql` chỉ cần Node, binary DB và repo. `--upgrade` cần Git có lịch sử đến dd2751b. `--integrated` bắt buộc có No11, No14 và Home trong cùng bản. `--checks` chạy bộ Node. `--t2` chạy npm ci và test:t2 trên bản sao đổi cổng. Nếu thiếu Chromium, dùng `npm --prefix tests exec -- playwright install chromium`.
- `--drafts` là chế độ lịch sử để đối chiếu hai bản PR trước ghép bằng git archive và tar.exe. Chỉ dùng khi có hai commit ghim trong [env.cjs](../../../tests/no50/env.cjs) và đã kiểm tra các worktree anh em. Lượt nghiệm thu dùng `--integrated`.
- Lượt ứng dụng dùng phiên và CSRF thật, GET và thao tác trình duyệt thật. [HTTP](../../../tests/no50/http.cjs) so kết quả JSON, kể cả mọi trang của bộ thông thường, khách không có đơn, ID, thời gian và từng dòng lịch sử. [Vue](../../../tests/no50/vue.cjs) so ô hiển thị và đích liên kết. [Ghi thử](../../../tests/no50/write.cjs) tách khỏi [dữ liệu mẫu thử](../../../tests/no50/fixtures.cjs). Lỗi làm CLI trả mã khác 0. Dùng tên ca, chủ, kỳ, trường và stack để xác định bước lỗi.
- `--shots` lưu ảnh vùng dữ liệu thử và [JSON Lines](samples.jsonl) từ SQL 05 sau khi so thành công. Mỗi dòng chứa tên ca, chủ, ngày, kỳ, No11 toàn bộ và theo kỳ, đối tượng báo cáo, hai danh sách Home. Không lưu thông tin phiên. Với #45, lấy `report.months` và sáu chuỗi trong `report` theo cùng chỉ số. Giữ đơn vị đồng, chỉ đổi đơn vị khi vẽ. Với #51, dùng riêng 01–04, mở KH00001 của U1/U2 trước khi thử tình huống A/B ở DB mới.

## Nạp từ DB trống

So `git diff dd2751b origin/main -- database` với [#19](https://github.com/ngynneyu/team_19_no_3/pull/19) của #4. T4 đổi 01, 03, thêm migration 031/040 và cập nhật `03_orders_activities.md`, `README.md`. #50 giữ [biên bản T2](../../../database/04_integration.md), DDL, seed và cả ba test gốc. Kiểm [đặc tả No3](../../requirements/No3_quan_ly_khach_hang_crm.md#db), [ghi chú giảng viên](../../requirements/lecturer-note.md) và code đã ghép trước các đề xuất trong [thiết kế](../../design/database.md).

[Runner môi trường](../../../tests/no50/env.cjs) gọi `mysql_install_db.exe` và `mysqld.exe --no-defaults` với datadir mới ngoài webroot, chỉ lắng nghe loopback ở 33550 (ứng dụng) hoặc 33551 (SQL). Client XAMPP Ver 15.1 Distrib 10.4.32, server 10.4.32-MariaDB. Chọn `information_schema` để kiểm instance trước CREATE. Đo `@@datadir`, `DATABASE()`, `@@foreign_key_checks=1`, `@@time_zone='+07:00'`, ngày Việt Nam và cổng bằng CLI, đối chiếu PHP qua PDO thật khi có server. Cố ý trỏ PHP lệch DB trước seed và thử dấu CLI sai, cả hai bị chặn. Không thay giờ máy hoặc SQL mode. Các dấu PHP chỉ tồn tại trong bản sao tạm.

MySQL Community 8.4.11 Win64 dùng bản ZIP Oracle, chữ ký hợp lệ của client và server, `--initialize-insecure` trong thư mục mới, `--no-monitor` và tắt mysqlx. Cổng 33552 hoặc 13306 khi dùng `--ci-db`. Chế độ sau cần Git Bash và chỉ chạy cùng `--sql --mysql84`. CLI kiểm schema riêng, tạo tài khoản CI giới hạn trên crm_ci rồi chạy nguyên `bash tests/ci/run.sh database`. Không cài service. Khi dọn, gửi SHUTDOWN tới instance đã xác minh.

**Lỗi đã sửa trong #50.** Trên MySQL, dùng kết nối mới chưa SET rồi SOURCE 05 từng gặp 3995 vì REGEXP nhận biến kiểu binary. Ép bốn đầu vào sang CHAR utf8mb4 trước REGEXP, kiểm thêm dạng số của ID. Chạy lại từ trống trên cả hai hệ, 13 đầu vào sai đều trả INVALID, đổi U1 → U2 trong cùng phiên đúng. Một lượt MariaDB gặp 1064 trong lúc sửa tệp, đã dừng và chạy lại toàn bộ bằng tệp cuối. Dùng `--no-monitor` để tránh lỗi EPERM khi dừng tiến trình giám sát MySQL trên Windows.

Lệnh thực tế do CLI gọi từ gốc repo, minh họa lần hai. Lần một thay `crm50_app` bằng `crm50_repeat`. Các lệnh dùng root chỉ trong instance mới do bộ thử tạo. Không copy lệnh vào server đang dùng.

```text
D:/xampp/mysql/bin/mysql.exe --no-defaults --protocol=tcp -h127.0.0.1 -P33550 -uroot --abort-source-on-error --default-character-set=utf8mb4 -B -N information_schema
CREATE DATABASE crm50_app CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
D:/xampp/mysql/bin/mysql.exe --no-defaults --protocol=tcp -h127.0.0.1 -P33550 -uroot --abort-source-on-error --default-character-set=utf8mb4 -B -N crm50_app
SHOW TABLES;
SOURCE database/01_admins_users.sql
SOURCE database/02_customers.sql
SOURCE database/tests/02_customers.test.sql
SOURCE database/03_orders_activities.sql
SOURCE database/tests/03_orders_activities.test.sql
SOURCE database/tests/04_integration.test.sql
```

Mỗi SOURCE nhận một lần gọi client, kiểm mã thoát và chuỗi `ERROR` ở cả hai luồng. Test 02 đi trước bảng con. 02/03 cùng tháng 12/2026. Chỉ dọn routine của SQL gốc. Không DROP bảng, TRUNCATE hay tắt FK. Quyền cần thiết ghi tại [README database](../../../database/README.md#chạy-lại-tự-động-trên-windows).

| Kiểm trước dữ liệu bổ sung | Kỳ vọng | crm50_repeat | crm50_app |
|---|---|---|---|
| SHOW TABLES · FK · múi giờ | Trống · 1 · +07:00 | Trống · 1 · +07:00 | Trống · 1 · +07:00 |
| Charset · collation | utf8mb4 · utf8mb4_unicode_ci | Đúng | Đúng |
| 02 | 3 2 1 3 0 | 3 2 1 3 0 | 3 2 1 3 0 |
| 03 · cv13 | PASS 6 1 5 1 15 | PASS 6 1 5 1 15 | PASS 6 1 5 1 15 |
| 04 · cv04 | PASS 12 5 14 8 | PASS 12 5 14 8 | PASS 12 5 14 8 |
| Admin / User / khách / đơn / lịch sử | 1 / 4 / 48 / 96 / 48 | 1 / 4 / 48 / 96 / 48 | 1 / 4 / 48 / 96 / 48 |

[Log](run.txt) có `NOW()`, `CURRENT_DATE`, SQL mode, hai lần nhập, dấu bản chạy và dòng dọn cuối. Các phép thử ràng buộc chạy trong transaction với rollback hoặc đóng kết nối khi câu lệnh bị từ chối. Dữ liệu cần đọc ở nhiều kết nối được commit cho chủ có tiền tố ngẫu nhiên theo lượt. Ngừng ghi khi lấy snapshot và kiểm lại ba bảng nghiệp vụ sau mỗi vòng SQL → HTTP → Vue. Mở snapshot mới sau mỗi thay đổi. Trong `finally`, kiểm lại dấu, xóa lịch sử, đơn, khách, User đúng tiền tố, xác nhận số dòng gốc. Đóng Chromium, dừng đúng các tiến trình con, kiểm đường dẫn và dấu thư mục trước khi xóa cả instance, phiên và bản build. Không dùng lại DB đã đăng nhập làm seed sạch.

## Schema

[Kiểm 57 cột](../../../tests/no50/schema.cjs) đối chiếu 55 cột No3 và hai cột kỹ thuật T4, so `SHOW CREATE TABLE` và `information_schema` cho từng cột, dấu số, độ dài, NULL, mặc định, tự tăng, thời gian cập nhật, khóa và quy tắc FK. Kết quả trong [log SQL](sql.txt).

| No3 | Ràng buộc DB | Kiểm tra tại PHP | Thực đo và chênh lệch |
|---|---|---|---|
| Năm bảng | InnoDB, mỗi ID INT signed AUTO_INCREMENT, FK cùng kiểu | PDO dùng utf8mb4 | Đúng 5 bảng, 5 PK, 7 UNIQUE ngoài PK, 5 FK, không bảng phụ |
| admins 7 cột · users 14 | Login ID và email duy nhất, mật khẩu VARCHAR(64) và (255) | [Login](../../../final-api/app/controller/login.php) giữ tương thích Admin, User dùng password_hash khi tạo và password_verify khi vào | Đăng nhập mẫu thành công, trùng bị 1062. Trạng thái U1–4 là 1, 1, 0, 2 |
| customers 13 cột | FK User RESTRICT, UNIQUE theo chủ cho code, email, phone và cặp (user_id,id), phone VARCHAR(11) | [No7/8](../../../final-api/app/model/customer.php) và [chuẩn hóa](../../../final-api/app/controller/customer-input.php) | 0 mồ côi, 0 thiếu mọi liên hệ, 0 sai phone. CHECK từ chối chuỗi trống riêng, cho cả ba NULL. PHP bắt buộc ít nhất một kênh |
| orders 15 cột | FK User và FK ghép tới khách cùng chủ, RESTRICT, mã duy nhất theo chủ. DECIMAL(12,0) và hai DECIMAL(15,0) | [No12/13](../../../final-api/app/controller/order-input.php) tính lại tổng, biên số lượng, giá và thu theo trạng thái | 0 mồ côi, 0 sai chủ, 0 sai tiền. Chặn xóa khi chỉ có đơn hủy |
| customer_activities 8 cột | FK User RESTRICT, FK ghép xóa theo khách, loại 1–5, hẹn sau lần chăm sóc | [No9](../../../final-api/app/model/customer_activity.php) khóa khách, cập nhật hẹn cùng giao dịch | 0 mồ côi, 0 sai chủ, 0 sai loại/giờ, 0 lệch hẹn mới nhất. Xóa thử khách 2 rồi rollback, lịch sử 1 → 0 → 1 |

`--upgrade` nạp mốc #4 vào crm50_upgrade trống, kiểm thiếu cột trước khi áp dụng 031 và 040 đúng một lần. `users.session_version INT UNSIGNED` và `orders.edit_version BIGINT UNSIGNED` đều NOT NULL DEFAULT 0. Đúng 4/4 và 96/96 giá trị 0. Giữ mọi giá trị cột cũ, toàn bộ tập kết quả 05 cho U1 và U2 khớp DB nạp trực tiếp T4.

Đơn có số lượng 1–100.000, đơn giá 0–1.000.000.000, tổng tối đa 999.999.999.999. Trạng thái 1/4 thu 0, 2 thu dương dưới tổng, 3 thu đủ. Test 03 kiểm cả tổng tối đa. Ngoài test gốc có 19 ca âm bắt đúng 1062, 1451, 1452 hoặc 4025 trên MariaDB (3819 thay cho 4025 trên MySQL). Đã kiểm riêng biên 100.000 × 0 và 1 × 1.000.000.000. Không phát hiện sai lệch cần sửa 01–04.

## Số liệu hai chủ

**Cách đọc.** No6, No9, No11, No14 và Home chạy trên cùng bản tích hợp. Các cột Vue ghi giá trị quan sát của màn có hỗ trợ. Ca chỉ gọi API ghi “chỉ HTTP”. Xem [log theo tên ca](run.txt) và [các giá trị SQL chi tiết](samples.jsonl).

Ngày kiểm 30/12/2026. Mặc định 12 tháng từ 01/01/2026 đến trước 01/01/2027, kỳ trước là năm 2025. Tháng thử A/B từ 01/11 đến hết 30/11/2026, kỳ trước tháng 10. Mỗi chủ có KH00001, đơn đầu DH000001. A là User 5, khách 49, đơn đầu 97. B là User 6, khách 50, đơn đầu 99. Bản sao A2x là User 7, khách 51, đơn đầu 102 và đơn ngoài kỳ 105. ID do DB thử cấp. Mã KH và DH độc lập theo chủ.

**Dòng / hợp lệ** lần lượt là số dòng No11 chưa lọc và số đơn No14 bỏ hủy trong kỳ. Bộ ba tiền là **doanh thu kỳ / đã thu kỳ / nợ mọi ngày**, đơn vị đồng. Cột Vue ghi doanh thu, tổng thu từ bảng tháng, nợ và trung bình.

| Bản · chủ · ca · kỳ | Dòng / hợp lệ | Kỳ vọng độc lập | SQL 05 | HTTP/JSON | Vue · trung bình | Lệch · kết quả |
|---|---:|---|---|---|---|---|
| Main · U1 · 12 tháng | 48 / 36 | 9.360.000 / 3.960.000 / 5.400.000 | 9.360.000 / 3.960.000 / 5.400.000 | 9.360.000 / 3.960.000 / 5.400.000 | 9.360.000 / 3.960.000 / 5.400.000 · 260.000 | 0 · đạt U1 |
| Main · U2 · 12 tháng | 48 / 36 | 9.360.000 / 3.960.000 / 5.400.000 | 9.360.000 / 3.960.000 / 5.400.000 | 9.360.000 / 3.960.000 / 5.400.000 | 9.360.000 / 3.960.000 / 5.400.000 · 260.000 | 0 · đạt U2 |
| Main · A1 · 11/2026 | 2 / 1 | 200.000 / 50.000 / 150.000 | 200.000 / 50.000 / 150.000 | 200.000 / 50.000 / 150.000 | 200.000 / 50.000 / 150.000 · 200.000 | 0 · đạt |
| Main · A2 · 11/2026 | 3 / 2 | 500.000 / 350.000 / 150.000 | 500.000 / 350.000 / 150.000 | 500.000 / 350.000 / 150.000 | 500.000 / 350.000 / 150.000 · 250.000 | 0 · [No9](no9-A2.png), [No11](no11-A2.png), [No14](report-A2.png) |
| Main · A2x · 11/2026 | 4 / 2 | 500.000 / 350.000 / 230.000 | 500.000 / 350.000 / 230.000 | 500.000 / 350.000 / 230.000 | 500.000 / 350.000 / 230.000 · 250.000 | 0 · [No11 lọc kỳ](no11-period.png) |
| Main · A3 · 11/2026 | 3 / 2 | 500.000 / 500.000 / 0 | 500.000 / 500.000 / 0 | 500.000 / 500.000 / 0 | 500.000 / 500.000 / 0 · 250.000 | 0 · [Home](home-A3.png) |
| Main · B1 · 11/2026 | 2 / 1 | 240.000 / 40.000 / 200.000 | 240.000 / 40.000 / 200.000 | 240.000 / 40.000 / 200.000 | 240.000 / 40.000 / 200.000 · 240.000 | 0 · đạt |
| Main · B2 · 11/2026 | 3 / 2 | 400.000 / 200.000 / 200.000 | 400.000 / 200.000 / 200.000 | 400.000 / 200.000 / 200.000 | 400.000 / 200.000 / 200.000 · 200.000 | 0 · đạt |
| Main · B3 · 11/2026 | 3 / 2 | 400.000 / 400.000 / 0 | 400.000 / 400.000 / 0 | 400.000 / 400.000 / 0 | 400.000 / 400.000 / 0 · 200.000 | 0 · [No14](report-B3.png) |

1. U1/U2 mỗi chủ có 24 khách, 12 Lead và 12 đã chuyển, 48 đơn chia đều bốn trạng thái, tổng gốc 10.560.000, 24 lịch sử của 22 khách, 18 hẹn đều đã quá hạn. KH00001 có ID 1 và 25, DH000001 ID 1 và 49. Hai lịch sử và bốn đơn mỗi khách cho ba đơn hợp lệ, 780.000 / 330.000 / 450.000. `customers` tổng hợp trước khi JOIN. `visits` và `orders` trả riêng từng dòng, gồm cả đơn hủy.
2. Với A, tạo DH000001 bằng 2 × 100.000 thu 50.000, DH000003 hủy 90.000. Đo A1. Thêm DH000002 đủ 300.000 cho [ví dụ ba đơn](../../../PROGRESS.md#ví-dụ-đối-soát-tiền). B lần lượt dùng 3 × 80.000 thu 40.000, hủy 70.000 và đủ 160.000. Mã được đặt trong fixture để giữ nguyên ví dụ. Tại A2/B2 No6 và thẻ No9 đếm 2, bảng No9 có 3 dòng, Home chỉ nhắc DH000001.
3. A2x sao chép ba đơn sang chủ riêng rồi thêm DH000004 chưa thu 80.000 ngày 31/10. No11 theo kỳ có 3 dòng, nợ 150.000. No6/9 và No11 cả đời có 3 đơn hợp lệ, doanh thu 580.000. Home và No14 cộng cả hai đơn nợ thành 230.000. Chênh 80.000 là do phạm vi ngày.
4. Kiểm No14 [trước](joined-before.png) và [sau](joined-after.png) khi thu trên cùng một tab, không tải lại tài liệu. Mở DH000001 từ Home #48, chọn Đã thanh toán, xác nhận và cập nhật ở No13. Trở về Home, mở lại từng màn. A thu thêm 150.000, B thu thêm 200.000. Hai lượt đều so nguyên dữ liệu khách, đơn, lịch sử của chủ còn lại trước và sau.

## KT-02

| Chủ · bản · bước | Kỳ vọng | DB / SQL | HTTP thực tế | Vue và kết quả |
|---|---|---|---|---|
| U1 ↔ U2 · main · đổi ID khách 1/25, đơn 1/49 và lịch sử 1/25 | Không thấy và không đổi dữ liệu | Hai phía giữ nguyên | Xem/sửa/xóa khách, xem/sửa/xóa đơn, xem/thêm/xóa chăm sóc chéo 404. Chọn khách khác chủ khi tạo đơn 422. Không có API sửa lịch sử | Chỉ HTTP · đạt hai chiều |
| U1/U2 · cùng mã, đổi `user_id` khi GET danh sách, báo cáo, nhắc việc | Chủ lấy từ phiên | ID và toàn tập theo 05 | So mọi trường nghiệp vụ với SQL. Home kiểm ngày server và sự hiện diện dấu phiên riêng | Tên, ID, top, số tiền, hẹn đúng từng chủ |
| U12 bị khóa sau đăng nhập, khách chưa đăng nhập, đã logout, Admin · 10 URL mỗi lượt | 403 và đúng lý do | Admin khóa rồi mở, session_version 0 → 1 → 1 | 30 `session_required`, 10 `wrong_role`, data null. Lượt khóa bắt đầu khi còn phiên, các GET sau khi phiên đã bị hủy | Chỉ HTTP · 40/40, thêm phiên cũ chưa dùng vẫn 403 sau mở khóa, đăng nhập mới 200 |
| U1/U2 · gửi DELETE thiếu CSRF rồi dùng CSRF thật | Phân biệt lỗi quyền với CSRF | Giữ nguyên | 403 `invalid_csrf` khi thiếu. 404 khi đủ CSRF nhưng sai chủ. Lịch sử dùng token riêng từ GET | Chỉ HTTP · đạt |

## KT-05

| Dữ liệu và bước · main trừ khi ghi rõ | Kỳ vọng độc lập | DB thực tế | HTTP thực tế | Vue · kết quả |
|---|---|---|---|---|
| U13 · hai phiên, hai worker xác nhận rồi tạo cùng lúc | Hai mã khác nhau | KH00001, KH00002, chuẩn hóa email thường và số 10 chữ số có 0 đầu | 2 × 201 | Chỉ HTTP · đạt |
| No7/8 · bỏ ba kênh, lặp email khác hoa thường, phone khác dấu ngăn hoặc thiếu 0 đầu | Không ghi | Dữ liệu giữ nguyên | 422 contact/email/phone cả khi PUT trực tiếp. Chấp nhận riêng email, phone 10 hoặc 11 chữ số, Facebook trùng | Chỉ HTTP · đạt |
| No12 · thử thu 0, 200.000, 200.001 trên tổng 200.000, số lượng 0/100.001, giá −1/1.000.000.001, tổng 10¹² | Từ chối | Không đổi | 8 × 422, No13 thử lại ba mức thu cũng 422 | Chỉ HTTP · đạt |
| Lead chỉ có đơn hủy, thử xóa khách, sửa đơn hợp lệ, hủy và xóa đơn trên main | Chặn xóa khách, chuyển đúng một lần | 1/NULL → 2/có mốc, giữ mốc khi hủy và xóa | Xóa khách 409, sửa và xóa đơn 200 | Chỉ HTTP · đạt |
| Hai No12 cùng chủ, gửi tổng client 1 đồng cho 2 × 100.000 mỗi đơn, thu 50.000 mỗi đơn, sửa tiếp No13 | Hai mã, tổng 400.000, đã thu 100.000 trước sửa | Hai mã riêng, đúng 400.000/100.000. Mốc chuyển giữ nguyên sau sửa | 2 × 201 rồi 200 | Chỉ HTTP · đạt |
| Khách chỉ có lịch sử, xóa bằng No6 | Xóa cả lịch sử | Khách và lịch sử còn 0/0 | DELETE 200 | Chỉ HTTP · đạt |
| No13 · hai form cùng phiên bản, cập nhật thu đủ rồi gửi form cũ và thử lại yêu cầu thành công | Giữ kết quả lần đầu | edit_version 0 → 1, thu 200.000 | 200, 409 `order_changed`, 200 | Chỉ HTTP · đạt |

## KT-06

U14 có ba đơn như A2. [Test ghi](../../../tests/no50/write.cjs) gọi POST hoặc DELETE `customer_activity.php` bằng CSRF riêng rồi đối soát ngay từng bước. Hẹn bằng thời gian chăm sóc bị 422. Bảng ghi loại mới nhất và hẹn, giờ Việt Nam tháng 12/2026. No9 đọc thêm API lịch sử, No6 chỉ hiện ngày, Home chỉ liệt kê hẹn đến hạn. Doanh thu/thu/nợ ở cả 10 bước là 500.000/350.000/150.000. [Log LATEST](run.txt) ghi cả số lịch sử còn lại.

| Bước | Kỳ vọng mới nhất | SQL | HTTP No9 | Vue No9 · Home #48 (PR #79) | Kết quả |
|---|---|---|---|---|---|
| 1 · thêm 26/12 | Gọi 29/12 12h | 1 · 29/12 12h | 1 · 29/12 12h | Gọi · trễ 1 ngày | Đạt |
| 2 · thêm 27/12 | Gặp 30/12 00h | 2 · 30/12 00h | 2 · 30/12 00h | Gặp · hôm nay | Đạt |
| 3 · nhập lùi 25/12 | Giữ bước 2 | 2 · 30/12 00h | 2 · 30/12 00h | Gặp · hôm nay | Đạt |
| 4 · trùng giờ 27/12 | ID lớn, Email | 4 · 30/12 23:59:59 | 4 · 30/12 23:59:59 | Email · hôm nay | [Hẹn No9](no9-KT06-4.png) |
| 5 · thêm 28/12 không hẹn | Không lấy hẹn cũ | 5 · NULL | 5 · null | Khác · không nhắc | Đạt |
| 6 · xóa mới nhất | Về bước 4 | 4 · 30/12 23:59:59 | 4 · 30/12 23:59:59 | Email · hôm nay | Đạt |
| 7 · xóa Email | Về bước 2 | 2 · 30/12 00h | 2 · 30/12 00h | Gặp · hôm nay | Đạt |
| 8 · xóa Gặp | Về bước 1 | 1 · 29/12 12h | 1 · 29/12 12h | Gọi · trễ 1 ngày | Đạt |
| 9 · xóa Gọi | Chỉ còn lần nhập lùi | 3 · 31/12 12h | 3 · 31/12 12h | Nhắn tin · không nhắc | Đạt |
| 10 · xóa hết | Trống | NULL · NULL | null · null | Chưa chăm sóc · không nhắc | Đạt |

## KT-07

**Bàn giao #45.** No14 gửi doanh thu, thu và nợ dạng số đến 9.007.199.254.740.991 đ, lớn hơn dùng chuỗi chữ số. Áp dụng cả dãy tiền tháng và doanh thu top. Home gửi tiền dạng chuỗi. Dùng BigInt để so đồng, chỉ quy đổi khi vẽ. Tỷ lệ rất lớn của No14 có thể là chuỗi thập phân. Đọc dấu tăng giảm từ `change_direction`, vì chênh nhỏ có thể làm tròn về 0%. [21 mẫu](samples.jsonl) là dữ liệu SQL đã chuẩn hóa, kiểu JSON thực được kiểm trước khi chuẩn hóa tại [HTTP](../../../tests/no50/http.cjs).

`params` hiển thị P, S, E và N. `period_orders` tính tất cả đơn trong khoảng ngày của No11, gồm cả ngày đầu và ngày cuối. `kpi` dùng [S,E) và kỳ trước [P,S) cùng N tháng, so tổng khách với đầu kỳ. `months` dựng lịch tăng dần, xử lý độc lập phát sinh khách, chuyển đổi và đơn. `top` chia cho tổng trước LIMIT 5. `no11` tính toàn bộ. [Số đo từng dòng](samples.jsonl) và [ảnh kỳ qua tháng trống](report-Calendar.png).

| Bản · chủ · thao tác | Kỳ vọng | SQL | HTTP/JSON | Vue | Đối chiếu |
|---|---|---|---|---|---|
| main · U1/U2 12 tháng · đổi trang 10/20 | 48 dòng gồm 12 hủy, tổng không đổi | 9.360.000 / 3.960.000 / 5.400.000 | Đúng từng trang, ngày và ID giảm | Đúng số dòng, các ô tiền và tổng trước LIMIT | Đạt |
| main · U1 · lọc hủy, KH00001 + Cà phê, sản phẩm không có | 12, 1, 0 dòng | Tổng hủy 0, DH000001 240.000 | 12, 1, 0 · đúng từng ID | 12, 1, 0, tổng cập nhật | Đạt |
| main · A2x · từ 01 đến 30/11, cả hai đầu | 3 dòng, nợ kỳ 150.000 | 150.000 | 150.000 | [150.000](no11-period.png) | Lệch 0 trong kỳ |
| #47 · U1/U2 · mặc định 12 tháng | Mỗi tháng 2 mới, 1 chuyển, 3 đơn | 780.000/330.000 mỗi tháng, lũy kế 2 → 24 | Đủ 12 phần tử cho mỗi chuỗi | 12 dòng, 7 thẻ, tỷ lệ 50% | Đạt |
| #47 · U1 · 01/2025–12/2026 | Đủ 24 tháng, 12 tháng đầu trống | 36 đơn, 24 khách | Đủ 24 phần tử | Đủ 24 dòng | Đạt |
| #47 · U2 · 12/2026 | Phát sinh giống tháng 11 | Thay đổi khách mới, đơn, doanh thu bằng 0% | 0/0/0 | 0%, không mũi tên | Đạt |
| #47 · U1 · 25 tháng, thiếu, sai tháng, ngược, tương lai | Từ chối | 05 trả INVALID cho tham số sai | 5 × 422 đúng trường | 25 tháng có lỗi ô đến, xóa thẻ cũ. Bốn ca khác chỉ HTTP | Đạt trong phạm vi |
| #47 · U8 Calendar · 09–11/2026, kỳ trước 06–08 | 6 đầu kỳ, 2 mới, 1 khách cũ chuyển, 8 cuối | 50%, tăng 33,3% tổng khách, giảm 66,7% khách mới | 50 / 33,3 / −66,7 | 50%, ▲ 33,3%, ▼ −66,7% | Đạt |
| #47 · U8 · sáu khách có doanh thu, thêm khách chỉ hủy | 180 + 150 + 120 + 90 + 60 + 60 nghìn | 660.000, 6 đơn, ID 52–56 | Tỷ trọng 27,3 / 22,7 / 18,2 / 13,6 / 9,1% | Đúng năm link No9, mở đúng khách đầu | ID 56 đứng trước 57, tổng 90,9% |
| #47 · U8 empty · 10/2026 | 0 phát sinh, giữ 7 khách | 7, trung bình NULL | 7, null, top rỗng | 7, “—”, thông báo trống | Đạt |
| #47 · U8 zero · 12/2026 | Có một đơn hợp lệ 0 đồng | Trung bình 0, tỷ trọng NULL | 0, null, số đơn giảm 80% | 0 đ, “—”, ▼ −80% | Đạt |
| #47 · U16 TinyUp/TinyDown · 11/2026 | 1 mới, 2 chuyển. So với 100.000 tháng 10 | 200%, doanh thu 100.001 rồi 99.999 | change 0, direction 1 rồi −1 | ▲ 0% rồi ▼ 0%, 200% | Đạt |
| #47 · U9 Old · 11/2026 | Tạo trước kỳ và chuyển trong kỳ, không khách mới | 1 / 0, tỷ lệ NULL | converted 1, conversion null | 1 khách đã chuyển, “—” | Đạt theo review #78 |
| #47, #48 · A2x → B3 | Đăng xuất và đăng nhập lại cùng trang | Nợ 230.000 → 0 | Phiên B trả dữ liệu B | Không còn tên A2x. No14 hiện 400.000 và nợ 0, Home nợ 0 | Đạt |

U8 có đơn đặt 01/09, 30/11 và 01/12, ngày tạo đơn là 30/12. Trong kỳ ba tháng, tháng 9 có 1 mới, 1 chuyển, lũy kế 7 và 180.000 đồng. Tháng 10 giữ 7 khách. Tháng 11 có 1 mới lúc 23:59:59 ngày 30, 0 chuyển, lũy kế 8, doanh thu và thu 480.000. Không cộng chuỗi lũy kế. Đơn hủy 999.999 và đơn 0 đồng đầu tháng 12 đều nằm ngoài tập sáu đơn hợp lệ của kỳ. Hai đơn 60.000 cộng đủ, không dùng SUM DISTINCT. Tỷ lệ và biến động làm tròn một chữ số, trung bình làm tròn đến đồng, chia cho 0 cho ra NULL. Khi gốc bằng 0 Vue hiện “—”.

### Tổng lớn hơn giới hạn số nguyên an toàn của JavaScript

Trên U15 (U12 nếu chỉ SQL), tạo 10.001 đơn trong tháng 11 cho hai khách, mỗi đơn 999 × 999.999.999 = 998.999.999.001 đồng. Một khách có 1 đơn, khách kia có 10.000. Đối chiếu rồi chuyển cả lô sang thu đủ bằng SQL trên DB riêng. Tổng kỳ vọng tính bằng BigInt độc lập. Ca này kiểm toàn bộ tổng, lấy trang đầu và cuối No11 qua HTTP và trang đầu trên Vue. No9 Vue mở khách có một đơn, API trên main đọc cả hai khách.

| Mốc | Kỳ vọng doanh thu / thu / nợ | SQL | JSON | Vue | Lệch |
|---|---|---|---|---|---|
| LargeDebt | T / 0 / T | T / 0 / T | T / 0 / T | T / 0 / T | 0 đồng |
| LargePaid | T / T / 0 | T / T / 0 | T / T / 0 | T / T / 0 | 0 đồng |

T = 9.990.998.990.009.001 đồng. Kiểm [thẻ tiền trên bản đã ghép](large-main.png) ở 1440 px. [SQL từng kỳ](samples.jsonl).

## KT-08

| Bản · chủ · bước ngày 30/12 | Kỳ vọng | SQL | HTTP/JSON | Vue | Kết quả |
|---|---|---|---|---|---|
| #48 (PR #79) · U10 Clock · hẹn hôm qua 23:59, nay 00:00, nay 23:59:59, mai 00:00, NULL | Ba đến hạn, một trễ 1 ngày | 3 / 1, ngày trễ 1,0,0 | Đúng ngày, ID và hình thức | [3 dòng, bảng nợ rỗng](home-Clock.png) | Đạt |
| #48 (PR #79) · U11 Bulk · 12 hẹn cùng giờ, 12 đơn xen kẽ 1/2 | 12/12, nợ 780.000 − 30.000 | 750.000, mỗi danh sách 10 | Đúng ID, ngày và tiền | [Hai bảng 10 dòng](home-Bulk.png), tóm tắt 12 và 750.000 | Đạt |
| U1/U2 và Bulk · Xem tất cả khách | Toàn bộ khách cần chăm sóc | 18, 18, 12 | No6 `needs_care=1`, mọi trang | Đúng bộ lọc và các dòng | Đạt |
| U1/U2 và Bulk · Xem tất cả đơn | Tất cả đơn 1/2 | 24, 24, 12 | #79 đúng tập, tổng trước giới hạn | [No11 đủ 12](debt-all.png) | Đạt |
| A1/A2, B1/B2 → A3/B3 · thu qua No13 | Chỉ nợ đơn đầu, sau đó cả hai bảng trống | 1 → 0 đơn mỗi chủ | Đúng, nợ về 0 | [Cả hai bảng trống](home-A3.png) | Đạt |

`due` và `balance` đếm, cộng toàn bộ. `appointments` lấy hẹn tăng dần rồi ID tăng, tính ngày lịch và chọn lần chăm sóc theo thời gian giảm rồi ID giảm. `debts` lấy ngày đặt cũ nhất rồi ID tăng. Các link tên khách mở No9, mã đơn mở No13. “Xem tất cả” truyền `payment_status[]=1&payment_status[]=2`. So toàn tập đã lọc theo thứ tự riêng của No6 và No11.

## Đối chiếu 13 ô của #50

| Ô | Điều kiện trên issue | Bằng chứng hoặc phần còn chờ |
|---|---|---|
| 1 · việc | Kiểm SQL main, phiên bản, quyền, thứ tự | [Nhập DB](../../../database/README.md) và [log hai lượt](sql.txt) |
| 2 · việc | Năm bảng No3, kiểu, khóa, tiền | [57 cột và ràng buộc](#schema) |
| 3 · việc | Admin, hai chủ, 12 tháng và dữ liệu thử | [U1/U2, A/B](#số-liệu-hai-chủ) và [fixture tách biệt](../../../tests/no50/fixtures.cjs) |
| 4 · việc | Độc lập SQL, JSON, Vue | [05](../../../database/tests/05_reconcile.sql), [so sánh](../../../tests/no50/http.cjs), [giao diện](../../../tests/no50/vue.cjs). [Lượt chính thức](run.txt) |
| 5 · ca | Import lại 01–04 | [Hai mốc 1/4/48/96/48](#nạp-từ-db-trống) |
| 6 · ca | Mồ côi, sai chủ, trùng, xóa và dọn | [KT-02](#kt-02), [KT-05](#kt-05), dòng RESTORED và CLEAN ở [log](run.txt) |
| 7 · ca | Một phần, hủy rồi thêm đơn đủ | [A1/A2](#số-liệu-hai-chủ), 200.000 → 500.000 |
| 8 · ca | No6/9, No11, No14, Home, thu đủ | [No11](no11-A2.png), [No14](report-A2.png), [A3](home-A3.png). [Cùng tab](joined-after.png) |
| 9 · ca | Chủ thứ hai, tháng, top, hẹn, LIMIT | [B3](report-B3.png), [KT-06](#kt-06), [KT-07](#kt-07), [KT-08](#kt-08). [Lượt MySQL](main.txt) |
| 10 · bằng chứng | Đúng DB, CLI/PDO, FK và dọn | [Môi trường](../../../tests/no50/env.cjs), kiểm dấu sai trước ghi, [log](run.txt) |
| 11 · bằng chứng | Lệnh, số đo, PHP và CI | [Chạy lại](#chay-lai), [bảng số liệu](samples.jsonl). Chờ CI đúng SHA #50 |
| 12 · bằng chứng | Mẫu #40, từng ca và giới hạn | Mô tả PR và [bảng chi tiết](#số-liệu-hai-chủ) |
| 13 · đóng | Review, xử lý góp ý, ghép, cập nhật | Chờ Hưng review, ghép main và cập nhật [PROGRESS](../../../PROGRESS.md) với PR, SHA và kết quả thật |

## Bàn giao và điều kiện đóng

- [x] Kiểm ba phụ thuộc, nạp DB trống và đối chiếu trên cùng ứng dụng đã ghép. [CI nền](https://github.com/ngynneyu/team_19_no_3/actions/runs/52740030842) đạt. [Workflow](../../../.github/workflows/ci.yml) chạy các tệp *.test.sql. 05 chạy riêng bằng CLI.
- [ ] Kiểm CRM CI đúng SHA PR, Hưng review, xử lý góp ý và kiểm lại sau sửa. Sau khi ghép mới cập nhật PR, SHA ghép và kết quả ở PROGRESS trước khi đóng.
- [ ] Vinh dùng 01–04 và bảng số liệu cho #49, #51. Hưng tổng hợp #52. Lượt này không thay thế hồi quy cả nhóm hoặc kiểm trên máy khác.
