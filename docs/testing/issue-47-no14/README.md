# No14 · Báo cáo bắt buộc · Biên bản local

**30/12/2026, giờ Việt Nam** · [#47](https://github.com/ngynneyu/team_19_no_3/issues/47) · CV-T5-02 · C-BB-05 · KT-02, KT-07. Uyên (C) phụ trách, hạn nội bộ 06/01/2027. Codex chạy kiểm tra trên Windows sau khi cả ba phụ thuộc đã đóng. Hưng (A) chưa review.

Nhánh `feature/47-report` lấy từ `origin/main` tại `8bcdaf1a67541058823d6d7468bf7ff3122c234d`. Kết quả dưới đây gồm thay đổi #47. Không coi SHA nền là SHA của bản nháp. [Sổ tiến độ](../../../PROGRESS.md) · [Mô tả PR và bảng bằng chứng từng ca](PR-DRAFT.md) · [SQL cho #50](reconcile.sql).

## Phạm vi và trạng thái

Lúc kiểm tra ngày 30/12, [#47](https://github.com/ngynneyu/team_19_no_3/issues/47) còn mở, không có bình luận. GitHub ghi nhận cả 3 phụ thuộc đã đóng, số phụ thuộc đang chặn bằng 0. Nhãn thủ công `blocked` vẫn hiện ở lần đọc này. Giữ nguyên nhãn và 18 ô trên GitHub.

| Phụ thuộc | Đã kiểm tại máy | Điều kiện nghiệm thu còn lại |
|---|---|---|
| [#38](https://github.com/ngynneyu/team_19_no_3/issues/38) đóng, [#69](https://github.com/ngynneyu/team_19_no_3/pull/69) đã ghép | No9 trên main, đủ 10 liên kết của hai top, ID ngoài chủ, số đơn, tiền và ngày chuyển đổi | Lặp lại trên main cuối |
| [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) đóng, [PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72) ghép tại `6475721` | No11 trên cùng bản Vue, PHP và DB với No14. Lọc hai biên ngày, tất cả các trang 10/20, tổng, sửa, hủy và xóa | Chạy lại nếu bản tích hợp thay đổi |
| [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) đóng, [PR #73](https://github.com/ngynneyu/team_19_no_3/pull/73) ghép tại `974a72f` | Schema, seed, PHP, phiên có `session_version`, UI và các bộ hồi quy trên nền mới | #40 giới hạn ở phần kiểm trên máy Uyên. Chưa xác nhận nghiệm thu T4 chung của nhóm |

**Lịch sử thử riêng ngày 27/12** · Trước khi ghép, chỉ API No11 từ PR #72 tại `94267e4` được dựng riêng để thử lọc, tổng và xóa. Lượt 28/12 dùng trực tiếp No11 đã ghép. [CI nền](https://github.com/ngynneyu/team_19_no_3/actions/runs/52674560601) đạt trên `8bcdaf1`. Theo dõi CI của #47 trên PR.

Từ `crm-draft` chỉ dùng ý tưởng chia chuỗi tháng, tên trường, so sánh và quy tắc hòa. Đã tách báo cáo khỏi nhắc việc và trình soạn đơn. Không làm Chart.js [#45](https://github.com/ngynneyu/team_19_no_3/issues/45), nhắc việc #48 hay chốt bộ SQL toàn dự án [#50](https://github.com/ngynneyu/team_19_no_3/issues/50).

## Xem và chạy lại

Dùng PowerShell 7 tại gốc worktree, PHP 8.6.0 x64 có PDO MySQL, Node 26.14.0, npm 11.21.3, Vue 3.5.47, Playwright 1.66.1. Bản chạy dùng MariaDB 10.4.32 của XAMPP và Chromium cửa sổ 156.0.8078.4. Phải có `mysql_install_db.exe`, `mysqld.exe` và `mysql.exe` trong thư mục `MARIADB_BIN`. Các cổng cần trống. Không dừng máy chủ của người khác.

```powershell
Push-Location final-frontend
npm ci
Pop-Location
npm ci --prefix tests
$env:MARIADB_BIN = 'D:/xampp/mysql/bin'
node tests/no47.cjs --demo
```

Khi hiện `Demo`, mở [Home](http://127.0.0.1:5173/) và dùng User 1 hoặc 2 trong [tài khoản seed](../../../database/04_integration.md). Chọn **Báo cáo** trên Home hoặc menu, hoặc mở [/#reports](http://127.0.0.1:5173/#reports). Chọn tháng bằng lịch tiếng Việt hoặc nhập `MM/YYYY` rồi bấm **Xem báo cáo**. Bảng dùng `MM-YYYY`. Đã kiểm lại lịch tiếng Việt và bảng trên Chromium, Firefox và WebKit ở chiều rộng 390 px. Bấm tên khách để sang No9. Nhấn Enter trong terminal để dừng và dọn DB demo. Dữ liệu thay đổi trong demo chỉ tồn tại trong lần chạy đó.

[Hướng dẫn chạy toàn bộ test](PR-DRAFT.md#lenh) gồm cả các biến tùy chọn. No11 chạy cùng API với No14. Dùng `--shots` khi muốn thay các ảnh bằng kết quả mới.

## Đối soát độc lập

[Runner CLI](../../../tests/report-env.cjs) tạo datadir ngẫu nhiên và bản sao API tạm, chỉ bind loopback. Trước CREATE DATABASE, kiểm `@@datadir` từ mysql CLI và PHP trên `information_schema`. Trước nạp, kiểm lại datadir, `DATABASE()`, FK, múi giờ, DB trống. Cố ý cho PHP trỏ nhầm DB và xác minh kiểm tra bị từ chối trước khi khôi phục đúng dấu. Không dùng cấu hình DB thật. Khi kết thúc hoặc có lỗi, `finally` đóng Chromium, dừng đúng tiến trình con và dọn đúng thư mục của lượt, bao gồm phiên, DB, bản sao PHP và bản build. Không tắt FK, không xóa bảng để chạy lại.

| Thứ tự theo [database/README](../../../database/README.md) | Quan sát |
|---|---|
| 01 → 02 | DB mới `test47`, utf8mb4, +07:00, FK 1, không lỗi |
| test 02 | `3 2 1 3 0` |
| 03 → test 03 | 02 và 03 cùng tháng 12/2026, `PASS 6 1 5 1 15` |
| test 04 | `PASS 12 5 14 8`. 1 Admin, 4 User, 48 khách, 96 đơn, 48 lịch sử |

[reconcile.sql](reconcile.sql) chỉ đọc dữ liệu. Đổi ba dòng SET đầu với chủ và hai tháng hợp lệ. Ví dụ `@owner = 2`, `@from_ym = '2026-01'`, `@to_ym = '2026-12'`. Trên DB demo mở client ở gốc repo và chạy `SOURCE docs/testing/issue-47-no14/reconcile.sql`. Mặc định lấy 12 tháng tới tháng hiện tại. Khi đổi tháng, nạp lại DB thử mới hoặc đặt kỳ theo tháng seed đã nạp.

```powershell
& "$env:MARIADB_BIN/mysql.exe" --no-defaults -h127.0.0.1 -P33447 -uroot --default-character-set=utf8mb4 test47
```

Bốn tập kết quả lần lượt cho gốc so sánh và nợ ngoài kỳ, KPI, lịch tháng tạo bằng CTE đệ quy, xếp hạng theo hàm cửa sổ. SQL đếm lại tổng khách đến cuối từng tháng độc lập với lũy kế PHP. [Bài thử](../../../tests/no47.cjs#L20-L46) so sánh toàn bộ đối tượng JSON kể cả mảng, thứ tự top, tên, mã, ID, tiền và tỷ trọng. Không cộng dãy lũy kế.

### Seed 01–12/2026

| Chỉ tiêu | Kỳ vọng mỗi User | U1 SQL = API | U2 SQL = API | Sai lệch U1 / U2 |
|---|---:|---:|---:|---:|
| Khách cuối kỳ / mới / chuyển | 24 / 24 / 12 | 24 / 24 / 12 | 24 / 24 / 12 | 0 / 0 |
| Chuyển đổi | 50% | 50% | 50% | 0 / 0 |
| Dòng cả hủy / hợp lệ | 48 / 36 | 48 / 36 | 48 / 36 | 0 / 0 |
| Doanh thu | 9.360.000 | 9.360.000 | 9.360.000 | 0 / 0 |
| Đã thu | 3.960.000 | 3.960.000 | 3.960.000 | 0 / 0 |
| Trung bình | 260.000 | 260.000 | 260.000 | 0 / 0 |
| Nợ / số đơn nợ | 5.400.000 / 24 | 5.400.000 / 24 | 5.400.000 / 24 | 0 / 0 |
| Mỗi tháng mới / chuyển / số đơn | 2 / 1 / 3 | 2 / 1 / 3 | 2 / 1 / 3 | 0 / 0 |
| Mỗi tháng doanh thu / thu | 780.000 / 330.000 | 780.000 / 330.000 | 780.000 / 330.000 | 0 / 0 |
| Lũy kế | 2, 4, …, 24 | 2, 4, …, 24 | 2, 4, …, 24 | 0 / 0 |
| Mỗi dòng top | 3 đơn, 780.000, 8,3% | 3 / 780.000 / 8,3% | 3 / 780.000 / 8,3% | 0 / 0 |
| ID top theo chủ | U1 1,3,5,7,9 và U2 25,27,29,31,33 | 1,3,5,7,9 | 25,27,29,31,33 | 0 / 0 |

Số dòng bao gồm hủy lấy từ No11. Cả bốn gốc so sánh là 0, `change` trả bốn `null`. Sau khi chỉ đổi tên KH00001 của U2 và thêm đơn 80.000 chưa thu, U2 có doanh thu 9.440.000, nợ 5.480.000, ID 25 dẫn đầu. U1 giữ nguyên toàn bộ JSON. Cả hai cùng khớp SQL sau thay đổi.

### Tập riêng B

User 5 trong lượt này, 01/09–30/11/2026, kỳ so sánh 01/06–31/08. Tạo 3 khách trước tháng 6, D trong tháng 6, 4 đơn đã thu 150.000 của khách khác D. Thêm Lead vào đầu 01/09 và cuối 30/11 lúc 23:59:59. D chuyển ngày 01/09, có 2 lịch sử và 3 đơn như [mục 9](../../../PROGRESS.md#9-sổ-kiểm-thử). Một khách tạo và chuyển lúc 00:00 ngày 01/12 nằm ngoài kỳ.

| Giá trị | Kỳ vọng | Vue, HTTP và SQL | Sai lệch |
|---|---|---|---|
| Cuối kỳ / mới / chuyển | 6 / 2 / 1 | 6 / 2 / 1, chuyển đổi 50% | 0 |
| Thay đổi khách / mới / tiền / đơn | +50 / +100 / −16,7 / −50% | +50 / +100 / −16,7 / −50% | 0 |
| Mới / chuyển / lũy kế | 1,0,1 / 1,0,0 / 5,5,6 | 1,0,1 / 1,0,0 / 5,5,6 | 0 |
| Doanh thu / thu / đơn theo tháng | 200000,0,300000 / 50000,0,300000 / 1,0,1 | 200000,0,300000 / 50000,0,300000 / 1,0,1 | 0 |
| Tiền / đã thu / đơn / trung bình | 500000 / 350000 / 2 / 250000 | 500000 / 350000 / 2 / 250000, D chiếm 100% | 0 |
| Nợ trước → sau thêm 80.000 vào 01/12 | 150000 trên 1 → 230000 trên 2 | 150000 trên 1 → 230000 trên 2, các trường khác không đổi | 0 |

No9 cộng cả đời khách. Phạm vi trùng với No14 cho D và từng khách top seed. No11 đếm cả đơn hủy. Nợ No11 lọc theo ngày chỉ còn 150.000. Trong ảnh đối chiếu, ô ngày của No11 dùng DD-MM-YYYY theo No11 mới. Nợ No14 luôn lấy tất cả đơn trạng thái 1/2. Xem [No11 sau lọc](orders-filter.png) và [trang cuối cỡ 20](orders-page.png). Sau khi xóa đơn đã thu đủ 300.000 trên No11, doanh thu còn 200.000, đã thu 50.000, nợ hiện tại của No14 vẫn 230.000. [Ảnh 3 tháng](three-months.png) · [Tháng trống](empty.png) · [Điện thoại](mobile.png) · [Máy tính](desktop.png) · [Chọn tháng tiếng Việt](month-picker.png).

## Hợp đồng bàn giao

[Controller](../../../final-api/app/controller/report.php) kiểm quyền trước khi kiểm tháng. [Model](../../../final-api/app/model/report.php) dùng 8 truy vấn dữ liệu có tham số trong giao dịch chỉ đọc REPEATABLE READ. Kỳ chọn `[S,E)` và kỳ trước `[S − N tháng,S)` đều tính từ ngày 01 theo giờ Việt Nam. Gốc của tổng khách là số đã có trước S, gồm cả Lead. Chuyển đổi dùng `converted_at` độc lập với ngày tạo. Doanh thu, đã thu, số đơn và top cùng theo `order_date`, bỏ trạng thái 4. Tổng nợ theo chủ không lọc ngày.

[Ví dụ JSON đầy đủ](PR-DRAFT.md#json) cho #45 dùng cùng chỉ số tăng dần của `months` và sáu mảng số liệu. `months` là chuỗi `YYYY-MM`, các trường đếm và ID là số nguyên. Phía server kiểm tổng 5 chuỗi phát sinh và giá trị lũy kế cuối. [Client](../../../final-frontend/src/services/api.js) chỉ gửi `from` và `to` qua GET có cookie. [Vue](../../../final-frontend/src/components/Report.vue) và [hàm kiểm](../../../final-frontend/src/services/report.js) từ chối phản hồi sai kiểu, sai kỳ hoặc thiếu dữ liệu. Thay đổi bộ lọc hủy request cũ. [App](../../../final-frontend/src/App.vue) ẩn màn hình khi kiểm phiên, giữ cả kỳ đang nhập và kỳ đã gửi nếu dấu phiên vẫn khớp. Trước khi hiển thị kết quả, Vue kiểm lại dấu phiên qua `session.php`. Nếu cookie đổi mà không có sự kiện đổi tab, Vue bỏ phản hồi cũ và xác minh lại. Khi đổi liên tiếp, màn hình yêu cầu thử lại. Tên khách cũ chỉ gồm khoảng trắng được thay bằng mã trên liên kết No9. Không lưu số liệu vào storage.

**Các quy ước cần xác nhận** cùng nhóm trước nghiệm thu

- Chưa có khách mới thì `conversion = null` và hiện “—” kèm số đã chuyển. Không giới hạn 100%. Chuyển đổi khách cũ được tính theo #47. Chưa có xác nhận của giảng viên cho trường hợp mẫu số 0.
- Tỷ lệ chuyển đổi và tỷ trọng làm tròn 1 chữ số thập phân. Trung bình làm tròn đồng gần nhất, đúng nửa đồng làm tròn lên. Không có đơn thì `average = null`. Gốc so sánh 0 trả `null` theo đề. Gốc dương bằng kỳ hiện tại trả 0%, không mũi tên.
- Cùng doanh thu xếp ID tăng dần. Giữ đơn hợp lệ 0 đồng. Khi doanh thu kỳ 0, `share = null`, hiển thị “—”.
- Tiền cộng trừ bằng DECIMAL và số nguyên PHP 64-bit. Trả số nguyên đồng đến 9.007.199.254.740.991. Tổng lớn hơn dùng chuỗi chữ số không dấu phân cách, Vue đọc `BigInt`. Tệp #45 cần xử lý cả hai kiểu trước khi đổi đơn vị. Đã thử biên `PHP_INT_MAX` bằng PHP CLI. Giá trị lớn hơn 1 đơn vị bị từ chối bằng `OverflowException`. Chưa tạo tập đơn có tổng lớn tới mức đó trong DB.

## Đối chiếu 18 ô của issue

Số ca tham chiếu lượt đầy đủ `--t2 --shots` trong [bảng bằng chứng](PR-DRAFT.md#cases). Giữ nguyên checklist trên GitHub.

| Ô | Yêu cầu | Tệp và ca | Trạng thái |
|---:|---|---|---|
| 1 | Home, mặc định, kiểm tháng | App.vue, Report.vue, report.php · 5, 10, 13–16, 21 | Đạt local |
| 2 | GET, mảng, tiền, ID | api.js, model/report.php, report.js · 3–12, 35 | Đạt local, chờ thống nhất kiểu tiền lớn |
| 3 | Thẻ 1–3 | model/report.php · 26, 30–32 | Đạt local, chờ quy ước chia 0 |
| 4 | Thẻ 4–7 | model/report.php · 26–30, 33, 39–41 | Đạt local |
| 5 | % thay đổi và bảng tháng | Report.vue · 16, 26, 30 | Đạt local |
| 6 | Top, tỷ trọng, rỗng | Report.vue, reconcile.sql · 6, 11, 26, 30–34, 36 | Đạt local, chờ xác nhận hòa và 0 đồng |
| 7 | Auth, PDO, lỗi, helper | controller/report.php, api.js · 1, 2, 14, 23, 37–38, 44–45 | Đạt local |
| 8 | Biên tháng, đổi kỳ nhanh | [PHP](../../../tests/php/report.php), [Node](../../../final-frontend/tests/report.test.js) · 13–19, 26 | Đạt local |
| 9 | D chuyển sau khi tạo, tháng trống, gốc 0 | reconcile.sql · 3, 8, 26, 30–32 | Đạt local |
| 10 | Ba đơn, thêm nợ 80.000 | [Tập B](../../../tests/no47.cjs#L446-L524) · 26–29 | Đạt local trên No11 đã ghép |
| 11 | Top, hòa, tách chủ | [Trình duyệt](../../../tests/no47.cjs) · 3–12, 23–25, 30–36 | Đạt local |
| 12 | KT-02, 403, ID, CSRF | no47.cjs · 1–2, 7, 12, 23–25, 37–43 | Đạt local, xóa qua No11 |
| 13 | Mạng, phiên, F5, màn hẹp, HTML | [Mount Vue](../../../final-frontend/tests/session-avatar.test.js) · 5, 10, 17–25, 27, 45 | Đạt local |
| 14 | Hồi quy và hợp đồng | [Mô tả PR](PR-DRAFT.md), ảnh, SQL, test PHP/Node/Playwright | Có bản local |
| 15 | DB thử, dấu nhận diện và dọn | [Môi trường](../../../tests/report-env.cjs), [đọc đồng thời](../../../tests/php/report_snapshot.php) | Đạt cả khi sai dấu và khi có lỗi |
| 16 | Lint, helper, Node, build, CI | [Lệnh và số đạt](PR-DRAFT.md#lenh) | Local đạt, chờ CI #47 |
| 17 | Bằng chứng theo #40 | [Bảng từng ca](PR-DRAFT.md#cases) | Đã soạn local, phải cập nhật sau mỗi thay đổi |
| 18 | Hưng review, ghép và đóng | [PROGRESS](../../../PROGRESS.md) | Chờ Hưng review và CI |

## Kiểm lại sau khi các phụ thuộc đóng

- [x] Xác minh #38, #39, #40 và SHA main. Đối chiếu schema, seed, phiên, App.vue, api.js, session-avatar.test.js và PROGRESS.md trên `8bcdaf1`.
- [x] Nạp DB mới. Đối chiếu lại No9, No11–13, No14, KT-02, KT-07 và phiên nhiều tab. Bộ kiểm #47 dùng No11 trên main cho cả UI và HTTP.
- [ ] Nếu main hoặc bản nháp thay đổi, chạy lại trên SHA tích hợp mới và thay bằng chứng tương ứng.
- [ ] Chốt các quy ước, chạy lại kiểm tra và lưu bằng chứng đúng phiên bản sau mỗi sửa. Kiểm [CRM CI](../../../.github/workflows/ci.yml) trên SHA mới của #47, gồm MySQL 8.4. Docker Desktop chưa có daemon hoạt động trong lượt local này.
- [ ] Hưng review, xử lý góp ý, kiểm lại, ghép khi đạt, ghi link PR, SHA merge, CI và bằng chứng vào sổ rồi mới đánh dấu hoàn thành và đóng issue.
