# No1 · Nhắc việc trên Home User · 30/12/2026

[Issue #48](https://github.com/ngynneyu/team_19_no_3/issues/48) · Uyên (C) · CV-T5-03 · C-BB-06 · hạn 07/01/2027. Nhánh `feature/48-home-reminders` trên main `8bcdaf1a67541058823d6d7468bf7ff3122c234d`. Cả 7 issue phụ thuộc đã đóng. [PR #79](https://github.com/ngynneyu/team_19_no_3/pull/79) đã ghép vào main tại `7d6117f`. Issue #48 đã đóng.

## Xử lý hai góp ý sau merge

[Hưng review](https://github.com/ngynneyu/team_19_no_3/pull/79#pullrequestreview-6558894229) ghi nhận hai điểm không chặn merge. Bản sửa ngày 30/12 dựa trên `b8ed162`, đã đưa vào [nhánh tích hợp #47 tại e779146](https://github.com/ngynneyu/team_19_no_3/commit/e779146363b7e677b27df954c8a61b192747d9dc). Ảnh review-dates ghi nhận giao diện mới. Các ảnh trong biên bản ban đầu giữ nguyên để đối chiếu.

| Ca | Trước sửa | Sau sửa | Kiểm chứng |
|---|---|---|---|
| Giao thừa, GET vẫn trả 23:59:59 | Phản hồi hợp lệ bị bỏ, hiện lỗi | Hiện dữ liệu mới đã kiểm phiên. Hẹn lại theo thời gian còn đến nửa đêm cộng một giây. Nếu server vẫn đứng yên, dừng tự thử cho tới khi Home tải lại | [Test Vue](../../../final-frontend/tests/session-avatar.test.js) kiểm ngày cũ → ngày mới, giờ đứng yên, hủy khi rời trang |
| Ngày hôm nay, hẹn và ngày đặt | Hiện năm trước | Hiện dd-mm-yyyy, giữ HH:mm:ss của hẹn. ISO trong JSON và thuộc tính datetime được giữ nguyên | [Ảnh seed U1](review-dates.png) · [Ô trong bảng](../../../tests/no48.cjs) · [Luồng chăm sóc và thu nợ](../../../tests/no48-flows.cjs) |

Trên nhánh #48 riêng, hai test mới thất bại trước sửa. Sau sửa các lệnh đều trả 0. PHP reminders 9/9, Node 340/340 gồm 4 ca thời gian và định dạng đã kiểm riêng, Vite build đạt. Chạy `node tests/no48.cjs --t2` đạt SQL 3/3, T2 5/5 và Home 51/51 trên DB thử. Kiểm hai múi giờ, đổi phiên và lỗi mạng. Demo riêng với U1 kiểm ba vị trí ngày trên Chromium, thoát bằng Enter và dọn instance.

Trên nhánh tích hợp #47, kiểm lại PHP Nhắc việc 9/9, frontend 370/370, build, SQL 3/3, T2 5/5, Home 51/51. Ca F kiểm không phát GET nhắc việc khi đang xem báo cáo, kể cả khi báo cáo có số nợ và liên kết No9 của chính User. [Kết quả tích hợp](../issue-47-no14/README.md#review78).

[17 mục kiểm tra](acceptance.md) · [SQL đối chiếu](reconcile.sql) · [HTTP đã che](http.json) · [No11](no11.md) · [Tiến độ](../../../PROGRESS.md)

## Cách chạy lại

Windows, PowerShell 7, PHP CLI 8.6.0 (PDO MySQL, mbstring), XAMPP MariaDB 10.4.32, Node 26.14.0, npm 11.21.3, Vue 3.5.47, Vite 8.4.1, Playwright 1.66.1, Chromium có cửa sổ 156.0.8078.4. Bộ T2 dùng Chromium headless của Playwright. Từ gốc repo, không chạy hai bộ trình duyệt cùng lúc:

```powershell
Get-ChildItem final-api,tests/php -Recurse -Filter *.php | ForEach-Object { php -l $_.FullName; if ($LASTEXITCODE) { throw $_.Name } }
php tests/php/helpers.php
php tests/php/customer_activity.php
php tests/php/customer_activity_model.php
php tests/php/reminders.php
Push-Location final-frontend
npm ci
node --test --test-forbid-only "tests/**/*.test.js"
npm run build
Pop-Location
npm ci --prefix tests
# Nếu máy chưa có Chromium: npm --prefix tests exec -- playwright install chromium
$env:MARIADB_BIN = 'D:/xampp/mysql/bin'
# Máy kiểm đã có bản headed sau. Bỏ biến nếu dùng Chromium mặc định.
$env:PW_EXECUTABLE_PATH = "$env:LOCALAPPDATA/ms-playwright/chromium-1248/chrome-win64/chrome.exe"
node tests/no48.cjs --t2 --shots
# Hoặc: node tests/no48.cjs --demo              # chỉ seed, chờ Enter để dọn
git diff --check
git status --short
```

`--t2` gọi `npm --prefix tests run test:t2` khi PHP thử đã sẵn sàng, trước khi phục vụ build. `--shots` ghi ảnh của môi trường tương ứng; bỏ cờ để không ghi lại bằng chứng. Với `--demo`, mở [Home](http://127.0.0.1:5173/#home) bằng cửa sổ riêng, đăng nhập User 1/2 bằng tài khoản **seed thử** theo [hướng dẫn DB](../../../database/README.md); không dùng dữ liệu thật. API `GET http://127.0.0.1:8000/app/controller/reminders.php` cùng host, không tham số, dùng cookie từ đăng nhập; không đổi lẫn `localhost` và `127.0.0.1`. Chỉ mở được trong lúc chạy. Nhấn Enter tại terminal sau khi thử.

- [Môi trường CLI](../../../tests/no48-env.cjs) kiểm cổng 5173, 8000, 33348 trước khi chạy; nếu bận thì dừng, không tắt dịch vụ khác. Tạo thư mục ngẫu nhiên trong TEMP, datadir, bản sao API và phiên riêng. So realpath datadir, database, FK=1 và `+07:00` ở cả CLI và PHP qua truy vấn đọc, ban đầu trên `information_schema`, sau đó trên `test48` trống, utf8mb4. Cố tình lệch tên DB một lần để xác minh không cho seed. Không sửa cấu hình thật, không DROP/TRUNCATE, không tắt FK, không có endpoint thử ghi.
- Cùng ngày 30/12, nạp `01 → 02 → test 02 → 03 → test 03 → test 04`. Kết quả kiểm lần lượt `3/2/1/3/0`, `PASS 6/1/5/1/15`, `PASS 12/5/14/8`; seed trước fixture: 1 admin, 4 user, 48 khách, 96 đơn, 48 lịch sử. Thứ tự và câu INSERT chính xác trong [runner A–C](../../../tests/no48.cjs). Mỗi lượt tạo tài khoản thử riêng, trùng mã giữa các chủ là có chủ ý. D/E dùng UI và CSRF thật. Ca 500 chỉ trỏ bản sao API tạm vào schema không tồn tại cho một GET có phiên, phục hồi và kiểm lại dấu trước khi tiếp tục.
- `finally` đóng trình duyệt, chỉ dừng tiến trình con và kiểm tra thư mục, tên, dấu sở hữu rồi xóa đúng instance, bản build, API và phiên tạm. Đã quan sát dọn cả khi assertion thất bại lẫn khi đạt. Chỉ giữ ảnh và JSON đã che có chủ đích. Nếu qua ngày trong khi chạy, chạy lại trên cùng một ngày; không chỉnh đồng hồ hệ thống.
- Đối chiếu thủ công khi `--demo` đang chạy: mở `mysql.exe --no-defaults -h127.0.0.1 -P33348 -uroot --default-character-set=utf8mb4 test48` từ gốc repo. Đặt hai biến theo **đúng user và `data.today` của GET**, sau đó chạy cùng phiên:

```sql
SET @owner = 1, @today_vn = '2026-12-30';
SOURCE docs/testing/issue-48-home/reconcile.sql
SET @owner = 2;
SOURCE docs/testing/issue-48-home/reconcile.sql
```

Sáu SELECT độc lập dùng `DATE`, `DATEDIFF`, `ROW_NUMBER`, hiệu hai tổng, số theo trạng thái và số liệu No9. Trong lượt tự động, runner nạp lại SQL này cho từng lần đọc Home A–E, so với JSON và từng ô/ID/link Vue. Dùng được cho #49, #50; `--demo` không tạo bộ dữ liệu B–F.

<a id="kt08"></a>
## KT-08 · Ngày, giới hạn, tiền và danh sách

Các bộ số lần lượt là **đến hạn / quá hạn / đơn nợ / đồng**. D = 30/12/2026 theo PHP `Asia/Ho_Chi_Minh`, không phải ngày do trình duyệt gửi. Số hẹn đến hạn của seed tính lại bằng SQL theo D, không cố định bằng 18. Mỗi dòng dưới có chênh lệch 0 ở cả bốn số.

| Tập | Kỳ vọng từ SQL | HTTP 200 và Vue | Bằng chứng |
|---|---|---|---|
| A · U1, KH00001 ID 1 | 18 / 18 / 24 / 5.400.000 | 18 / 18 / 24 / 5.400.000 | [Desktop](a-home.png) |
| A · U2, KH00001 ID 25 | 18 / 18 / 24 / 5.400.000 | 18 / 18 / 24 / 5.400.000 | [Tab U2](f-tab-u2.png) |
| B · 5 hẹn gồm cả Lead và Khách hàng | 3 / 1 / 0 / 0 | 3 / 1 / 0 / 0, cả Việt Nam và Los Angeles | [Chỉ bảng nợ rỗng](b-hen.png) |
| C · 12 cặp, có trùng giờ/ngày | 12 / 11 / 12 / 1.500.000 | 12 / 11 / 12 / 1.500.000, mỗi bảng 10 | [375px](c-mobile.png) · [No6](c-no6.png) |
| D/E · trước thu đủ, đã xóa hết lịch sử | 0 / 0 / 1 / 150.000 | 0 / 0 / 1 / 150.000 | [Các bước](../../../tests/no48-flows.cjs) |
| E · sau thu đủ | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 0 | [Cả hai rỗng](e-home-thu-du.png) |
| XL · 10.001 × 998.999.999.001 + một đơn giá 0 trạng thái 1 | 0 / 0 / 10.002 / 9.990.998.990.009.001 | 0 / 0 / 10.002 / 9.990.998.990.009.001 | [Kiểm số đến đồng](../../../tests/no48.cjs) |

- A: mỗi chủ 48 đơn, mỗi trạng thái 12. Trạng thái 1 góp 3.600.000, 2 góp 1.800.000, 3 và 4 góp 0. Không hủy: 36 đơn, doanh thu 9.360.000, đã thu 3.960.000. U1 có 10 ID khách đầu `1,3,4,5,7,8,9,11,12,13`, đơn `2,3,6,7,10,11,14,15,18,19`. U2 có khách `25,27,28,29,31,32,33,35,36,37`, đơn `50,51,54,55,58,59,62,63,66,67`. Không trùng ID; 18/24 khách của U1 khi chọn Cần chăm sóc, 24 khi mở từ menu.
- B: 29/12 23:59:00 đỏ `rgb(187,48,59)` quá hạn 1 ngày; 30/12 00:00:00 và 23:59:59 cam `rgb(154,80,4)` Hôm nay. 31/12 00:00:00 và NULL không hiện. [PHP 9 ca cố định](../../../tests/php/reminders.php) qua tháng, năm, ngày nhuận và nhiều ngày. [Mount Vue thật](../../../final-frontend/tests/session-avatar.test.js) giả lập timer từ 23:59:59 qua giao thừa, đúng một GET mới, rời trang không còn timer. Không chờ nửa đêm thực tế.
- C: 6 đơn chưa thu × 100.000 + 6 đơn thu một phần × (200.000 − 50.000). Mười đơn ID 97–106 chỉ còn 1.250.000; hai ID khác vẫn tính trong tổng. Khách 54–63, trùng hẹn lấy ID nhỏ trước, nhiều lịch sử không nhân dòng, ID 55 có hẹn nhưng không lịch sử hiển thị “—”. 1440/1024/768/390/375px không tràn trang; 100 ô có nhãn trên mobile; HTML trong tên hiện nguyên văn. No6 Enter → GET lọc ngay, 10+2, đổi 20, bỏ chọn rồi tìm, menu, Back/F5. [No11 lọc nợ trên cùng bản tích hợp](no11.md).

<a id="kt06"></a>
## KT-06 · Lịch sử và ba đơn

Khách ID 66 của user thử DE. [Kịch bản D/E](../../../tests/no48-flows.cjs) kiểm từng POST/DELETE có CSRF → GET lịch sử → thẻ No9 → Home GET mới → SQL. Mỗi thao tác HTTP 200; 10/10 khớp. Hẹn lấy từ khách, không lấy MAX(id) hoặc MAX(hẹn). Khi trùng giây, ID lớn hơn thắng theo [PR #56](https://github.com/ngynneyu/team_19_no_3/pull/56).

| Thao tác, thời gian chăm sóc (12/2026) | Lịch sử kỳ vọng, mới nhất trước | Thực tế No9 / DB / Home | Lệch |
|---|---|---|---|
| +A 76, 26 08:15:11 | A | 28 09:10:21 · Gọi điện · quá 2 ngày | 0 |
| +B 77, 27 10:30:17 | BA | 30 18:30:22 · Gặp mặt · hôm nay | 0 |
| +C 78, 25 07:20:13 | BAC | Vẫn B, không lấy C nhập lùi | 0 |
| +D 79, 27 10:30:17 | DBAC | 29 14:45:23 · Email · quá 1 ngày, [No9](d-no9-trung-gio.png) → [Home](d-home-trung-gio.png) | 0 |
| −D | BAC | Khôi phục B | 0 |
| +N 80, 29 16:12:15, không hẹn | NBAC | Hẹn NULL, Home không còn khách, nợ vẫn 150.000 | 0 |
| −N | BAC | Khôi phục B | 0 |
| −B | AC | Khôi phục A | 0 |
| −A | C | 30 23:59:59 · Nhắn tin · hôm nay | 0 |
| −C | rỗng | Hai mốc NULL, Home không còn khách | 0 |

E: DH000001, ID 109 đặt 30/09/2025, tạo 30/12/2026 (cố tình ngoài 12 tháng để thử nợ không giới hạn kỳ), 2 × 100.000 thu 50.000. DH000002 thu đủ 300.000, DH000003 hủy 90.000. Cả 3 có trong No9, chỉ 2 tính doanh thu. Mở từ mã đơn → [No13 xác nhận](e-no13-xac-nhan.png) đã thu 200.000, SQL vẫn 50.000 cho đến POST update. Trước/sau **kỳ vọng = thực tế**: doanh thu 500.000 → 500.000, đã thu 350.000 → 500.000, còn 150.000 → 0; No6/No9 đều 2 đơn hợp lệ, [No9 sau lưu](e-no9-thu-du.png), [Home hết nợ](e-home-thu-du.png). Không nghiệm thu báo cáo #47.

<a id="kt02"></a>
## KT-02 · Quyền và phiên

[Ca F](../../../tests/no48-session.cjs): 24 nhóm. So toàn bộ bản ghi CRM U1/U2 trước/sau, không có thay đổi chéo. Guest, logout, khóa giữa phiên → 403 `session_required`; Admin → 403 `wrong_role`; không trả dữ liệu. Đổi ID khách 1 ↔ 25, đơn 2 ↔ 50 ở URL và GET/POST bị 404; thiếu hoặc sai CSRF ghi No9/13 → 403 `invalid_csrf`. Query giả chủ/ngày/limit/thứ tự/trạng thái không đổi kết quả Home. Đăng nhập, Admin, profile, báo cáo, hash lạ, màn chi tiết/danh sách không phát GET nhắc việc. Logout gỡ dữ liệu trước phản hồi, phiên sau đó 401.

Giữ phản hồi thật 200 và 403 của U1, đăng nhập U2 từ tab khác rồi thả: Chromium hủy request cũ, chỉ thấy [U2](f-tab-u2.png), không có JS error; mount test còn ép cả promise đã hủy trả kết quả/lỗi muộn, không ghi đè `finally`. Focus lỗi khi đổi cookie không storage → [gỡ cả header và thử lại](f-session-retry.png); lỗi riêng khối vẫn giữ menu. Playwright chủ động gây mất mạng, [503](f-503.png), HTML 403, JSON hỏng, thiếu orders; không hiện 0 giả, bấm Thử lại nhận 200 thật. Các lỗi chủ động này khác ca [PHP 500 thật](http.json).

## Bàn giao và kiểm lại

- **Hưng**: duyệt vị trí [App](../../../final-frontend/src/App.vue) sau menu, chỉ `isUser && currentRoute === 'home' && !loggingOut`, giới hạn fallback chung với profile/reports, xử lý kiểm phiên và logout. Giữ khối của #47 khi ghép; không thay App, client hoặc test phiên bằng bản cũ. [Component](../../../final-frontend/src/components/Reminders.vue) dùng dấu phiên công khai, abort và lịch tải theo giờ PHP. [Controller](../../../final-api/app/controller/reminders.php) + [model](../../../final-api/app/model/reminder.php) dùng cùng PDO, transaction REPEATABLE READ, bốn SELECT có chủ và một mốc giờ, không ghi CRM.
- **Vinh**: xác nhận hash Vue `#customers?needs_care=1`, mặc định trang 1/10 và hành vi menu, Back/F5. GET `needs_care=1` đã có trong [PR #67](https://github.com/ngynneyu/team_19_no_3/pull/67); [CustomerList](../../../final-frontend/src/components/CustomerList.vue) nhận prop trước khi tạo cả hai bộ lọc. [Routes](../../../final-frontend/src/services/routes.js) chỉ nhận preset được phép. Từ nháp cũ chỉ giữ ý tưởng nhóm truy vấn/bảng; không dùng `due=1`, `#order-edit` hoặc CSV trạng thái.
- **Uyên** theo dõi CI và xử lý góp ý trước khi ghép. [PR #78](https://github.com/ngynneyu/team_19_no_3/pull/78) của #47 cũng chỉnh App.vue. Khi ghép cần giữ cả hai luồng kiểm phiên và kiểm lại Home ↔ Báo cáo trên bản chung.
