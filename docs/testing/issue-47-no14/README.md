# No14 · Báo cáo bắt buộc · Biên bản local

**30/12/2026, giờ Việt Nam** · [#47](https://github.com/ngynneyu/team_19_no_3/issues/47) · CV-T5-02 · C-BB-05 · KT-02, KT-07. Uyên (C) phụ trách, hạn nội bộ 06/01/2027. Codex chạy kiểm tra trên Windows sau khi cả ba phụ thuộc đã đóng. Chờ Hưng (A) kiểm tra lại.

Nhánh `feature/47-report` tách từ `8bcdaf1`, đã đồng bộ `main` tại `7d6117f`. [Sổ tiến độ](../../../PROGRESS.md) · [Mô tả PR và bảng bằng chứng từng ca](PR-DRAFT.md) · [SQL cho #50](reconcile.sql).

<a id="review78"></a>
## Xử lý góp ý review

[PR #78](https://github.com/ngynneyu/team_19_no_3/pull/78) · [Issue #47](https://github.com/ngynneyu/team_19_no_3/issues/47) · 30/12/2026 (+07). [Hưng đã review bản 030955d](https://github.com/ngynneyu/team_19_no_3/pull/78#pullrequestreview-6559132318). Phần sửa báo cáo ở `af1df80`. Đã đồng bộ [main sau #79](https://github.com/ngynneyu/team_19_no_3/commit/7d6117fa47df6f30a71ffbac56c1d95ad5924636) vào `feature/47-report` tại `8c3396c`. Mã nguồn và test tích hợp ở [e779146](https://github.com/ngynneyu/team_19_no_3/commit/e779146363b7e677b27df954c8a61b192747d9dc). Xem kết quả CI theo head trong PR.

Đã giải quyết xung đột `App.vue`, `session-avatar.test.js` và `PROGRESS.md`. Giữ Home với `Reminders`, preset No6/11, kiểm tra `staleMarker` và Báo cáo với `Report`, kỳ theo phiên, hủy GET cũ. Client giữ cả hai API. Tránh kiểm tra phiên trùng khi focus.

- [#48 sau review](../issue-48-home/README.md) giữ dữ liệu hợp lệ nếu server chưa đổi ngày và chỉ hẹn thử lại thêm một lần. Hiển thị dd-mm-yyyy, giữ nguyên giờ và dữ liệu ISO. Ca 36 kiểm trang Báo cáo có nợ 5.400.000 đ và 5 liên kết khách nhưng không tải Nhắc việc. Ca 5 và 10 của #47 đối chiếu nợ Home với KPI theo từng chủ.
- Hưng đã đồng ý giữ số chuyển khi không có khách mới, cho phép tỷ lệ trên 100%, tính đơn 0 đ, tỷ trọng null khi tổng bằng 0 và xếp ID tăng khi hòa. #45 cần đọc cả hai kiểu tiền. #47 dùng số nguyên an toàn hoặc chuỗi chữ số khi lớn hơn. #48 luôn trả tiền dạng chuỗi. Dùng `BigInt(raw)` để đối chiếu chính xác.
- [Kiểm MySQL 8.4 ở #49](https://github.com/ngynneyu/team_19_no_3/issues/49) hoặc [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) cho riêng API và truy vấn No14. Docker daemon local không hoạt động. CI E2E chạy T2. Hai bộ tích hợp chuyên biệt chạy riêng trên MariaDB.

**Kết quả sau đồng bộ #79, 30/12/2026.** PHP lint 57/57, helpers 116/116, lịch sử 29/29, rollback 3/3, No14 71/71, Nhắc việc 9/9. Cài hai lockfile thành công. Node 370/370, không bỏ qua. Lần build đầu trùng tiến trình Vite của bộ tích hợp, chạy lại riêng đạt. Chạy tuần tự `node tests/no48.cjs --t2` và `node tests/no47.cjs --t2`. Mỗi lượt SQL 3/3 và T2 5/5. Home 51/51, Báo cáo 58/58. Hai DB riêng đều đã được dọn. Cả hai User có 24 đơn nợ, 5.400.000 đ trên Home và Báo cáo. Xem kết quả kiểm tra bổ sung trên [PR #78](https://github.com/ngynneyu/team_19_no_3/pull/78).

**Mốc local trước khi ghép #48.** Lint 54/54, helpers 116/116, lịch sử 29/29, rollback 3/3, PHP No14 71/71, Node 352/352, build đạt. SQL 3/3, T2 5/5, No14 58/58, No11 87/87, No12/13 132/132 và #40 74/74. Các lệnh kiểm cuối trả mã 0. Demo Chromium 390 × 844, vi-VN, U1 mở Home → Báo cáo, 7 thẻ, 12 dòng tháng, 5 khách. Nhập 09–11/2026 rồi Enter, GET 200 và Vue cùng 2.340.000 đ. Thoát bằng Enter, đã dọn phiên và DB. Các lượt demo và ảnh FIX-01–03 ở mốc này dùng dữ liệu thử trước khi ghép #48.

**Thử lại khi GET treo (ô 13, ca 19).** Giữ yêu cầu đầu chưa trả header, bấm Xem báo cáo lần nữa cùng kỳ. Trước khi thả yêu cầu đầu, Vue đã hiện 780.000 đ từ yêu cầu sau. Có thể chủ động khôi phục. Không thêm thời hạn tự hủy truy vấn. Nếu không thao tác và kết nối không kết thúc thì trạng thái tải tiếp tục.

| Mã | Lỗi review | Nguyên nhân | Cách sửa | Test mới | Trước sửa | Sau sửa | Bằng chứng |
|---|---|---|---|---|---|---|---|
| FIX-01 · P2 | Không chọn được tháng mới | Giới hạn lấy lúc tạo trang | Đọc lại giờ Việt Nam khi mở và hẹn giờ khi lịch còn mở | Ô 1, 8 · F01-01–10, gồm ca 13–16 và 46 | 12/2026 bị khóa dù Enter trả 780.000 đ | Đạt cả 4 mốc, hai ô và Enter | [Tháng](rollover-12.png) · [Năm](rollover-1.png) |
| FIX-02 · P3 | Mất ▲ hoặc ▼ | Suy dấu từ tỷ lệ đã làm tròn | So sánh hai số nguyên trên PHP trước khi chia | Ô 3–5, 9 · F02-01–11, ca 47–57 | Cả hai chiều đều 0%, class rỗng | 11/11, ▲ 0% xanh, ▼ 0% đỏ, bằng 0% không dấu | [Tăng](increase.png) · [Giảm](decrease.png) · [Bằng](equal.png) |
| FIX-03 · P3 | Lệch 0,2 điểm % | Đổi kết quả sang float | Ghép phần nguyên và phần mười, định dạng bằng BigInt | Ô 2, 5, 10 · F03-01–10, PHP và ca 58 | SQL đuôi ,7 còn HTTP và Vue ,5 | Khớp 3.333.333.333.333.166,7% | [101 đơn](exact-percent.png) · [SQL](reconcile.sql) |

### FIX-01 — Lịch chọn tháng

Tại 23:59 ngày 30/11/2026 giờ Việt Nam, Chromium đặt ở Los Angeles, mở kỳ mặc định 12/2025–11/2026. Tiến đồng hồ 120 giây trên cùng tab. So sánh chọn lịch và Enter cho riêng 12/2026. Kiểm thêm lịch đang mở qua 31/12, 28/02/2025 và 29/02/2024, cả hai ô, giữ nháp và chặn tháng tương lai. Tháng 01/2027 chỉ kiểm Vue. Không đổi giờ PHP hay hệ điều hành. Hủy hẹn giờ khi đóng lịch hoặc rời trang.

### FIX-02 — Chiều tăng giảm

Dùng 11 cặp tháng liên tiếp, mỗi tháng một đơn của cùng khách. So sánh SQL, GET, chữ, ký hiệu và class DOM. Dữ liệu 100.000 → 100.001 và chiều ngược cùng làm tròn về 0. Mốc 100.000.000 → 100.049.999 vẫn dưới nửa phần mười, thêm một đồng đạt 0,1%. Tập B kiểm cả bốn thẻ.

### FIX-03 — Độ chính xác phần trăm

Một User thử riêng có đơn 3 đ ngày 31/01/2024, 100 đơn ngày 01/02 mỗi đơn 1.000 × 999.999.999 đ, thêm 99.998 đ ngày 29/02, tất cả thu đủ. Đơn 500 đ chưa thu ngày 01/03 chỉ vào nợ. Dùng `GET report.php?from=2024-02&to=2024-02`. Số phần mười độc lập bằng `((99999999999998n - 3n) * 1000n + 1n) / 3n`. SQL dùng DECIMAL trước phép chia để tránh làm tròn trung gian sát ngưỡng. [PHP](../../../tests/php/report.php) kiểm gốc 0/1/2/3, dấu, nhớ sang phần nguyên và biên 64-bit.

## Hợp đồng JSON và bàn giao #45

- Bốn khóa của `kpi.change_direction` trùng với `kpi.change`. Tăng là 1, giảm là -1, bằng là 0 và gốc 0 là null ở cả hai đối tượng. Phải triển khai đồng bộ PHP và Vue vì client kiểm trường mới. Ví dụ với hai ca khác nhau, trích từ KPI.

```json
[
  {"revenue":99999999999998,"paid":99999999999998,"change":{"revenue":"3333333333333166.7"},"change_direction":{"revenue":1}},
  {"revenue":"9990998990009001","paid":0,"average":998999999001,"debt":"9990998990009001"}
]
```

- `change` và `conversion` trả số đến 14 chữ số phần nguyên và tối đa một chữ số thập phân. Từ 100.000.000.000.000% dùng chuỗi thập phân có dấu chấm và đúng một số lẻ. Tỷ trọng top tối đa 100% nên luôn là số nếu có mẫu số. Mẫu số 0 trả null. Không ép chuỗi qua Number.
- Tiền nguyên đồng trong KPI, chuỗi tháng và top dùng số tới 9.007.199.254.740.991, sau đó dùng chuỗi chữ số tới PHP_INT_MAX. Trung bình không vượt giá trị đơn lớn nhất của schema. #45 giữ nguyên dữ liệu gốc cho tooltip và #50. Với `v = BigInt(raw)`, chỉ tọa độ triệu đồng dùng `Number(v / 1000000n) + Number(v % 1000000n) / 1000000`. Không tính ngược đồng từ tọa độ.
- Đây là đề xuất biểu diễn JSON để nhóm xác nhận. Đề quy định đơn vị đồng, công thức, ngày đặt, bỏ hủy, gốc 0 và trung bình khi không có đơn. #47 tính chuyển đổi khách cũ. Quy ước làm tròn trung bình và tỷ trọng được ghi riêng để nhóm đối chiếu. Không thêm biểu đồ hay đổi schema.

## Phạm vi và trạng thái

Lúc kiểm tra ngày 30/12, [#47](https://github.com/ngynneyu/team_19_no_3/issues/47) còn mở, không có bình luận. GitHub ghi nhận cả 3 phụ thuộc đã đóng, số phụ thuộc đang chặn bằng 0. Nhãn thủ công `blocked` vẫn hiện ở lần đọc này. Giữ nguyên nhãn và 18 ô trên GitHub.

| Phụ thuộc | Đã kiểm tại máy | Điều kiện nghiệm thu còn lại |
|---|---|---|
| [#38](https://github.com/ngynneyu/team_19_no_3/issues/38) đóng, [#69](https://github.com/ngynneyu/team_19_no_3/pull/69) đã ghép | No9 trên main, đủ 10 liên kết của hai top, ID ngoài chủ, số đơn, tiền và ngày chuyển đổi | Lặp lại trên main cuối |
| [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) đóng, [PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72) ghép tại `6475721` | No11 trên cùng bản Vue, PHP và DB với No14. Lọc hai biên ngày, tất cả các trang 10/20, tổng, sửa, hủy và xóa | Chạy lại nếu bản tích hợp thay đổi |
| [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) đóng, [PR #73](https://github.com/ngynneyu/team_19_no_3/pull/73) ghép tại `974a72f` | Schema, seed, PHP, phiên có `session_version`, UI và các bộ hồi quy trên nền mới | #40 giới hạn ở phần kiểm trên máy Uyên. Chưa xác nhận nghiệm thu T4 chung của nhóm |

**Lịch sử thử riêng ngày 27/12** · Trước khi ghép, chỉ API No11 từ PR #72 tại `94267e4` được dựng riêng để thử lọc, tổng và xóa. Lượt 28/12 dùng trực tiếp No11 đã ghép. [CI nền](https://github.com/ngynneyu/team_19_no_3/actions/runs/52674560601) đạt trên `8bcdaf1`. Theo dõi CI của #47 trên PR.

Từ `crm-draft` chỉ dùng ý tưởng chia chuỗi tháng, tên trường, so sánh và quy tắc hòa. Đã tách báo cáo khỏi nhắc việc và trình soạn đơn. Không làm Chart.js [#45](https://github.com/ngynneyu/team_19_no_3/issues/45), nhắc việc #48 hay chốt bộ SQL toàn dự án [#50](https://github.com/ngynneyu/team_19_no_3/issues/50).

<a id="the-tien"></a>
## Thẻ tiền trên các cỡ màn hình trước lượt sửa review

Bản sửa local ngày 30/12/2026 trên `030955de7f634a4561abaac3c097cf9ea85eb0a0` của [PR #78](https://github.com/ngynneyu/team_19_no_3/pull/78), đã ghi trong `af1df80`. Ở 1440 px, giao diện cũ ngắt doanh thu giữa nhóm chữ số và đẩy ký hiệu đ của giá trị đơn trung bình xuống dòng riêng. Ca 35 bổ sung tái hiện lỗi trước khi sửa với thông báo `revenue wrapped or clipped at 1440`.

[Report.vue](../../../final-frontend/src/components/Report.vue) dành thêm chiều rộng cho Doanh thu và Giá trị đơn trung bình. Nếu Còn phải thu có từ 10 chữ số, thẻ này được chia thêm chỗ. Cỡ chữ được giới hạn theo chiều rộng bên trong thẻ và số chữ số của tiền gốc. Giữ cách định dạng nguyên đồng và không thay đổi API. Bảng tháng vẫn cuộn ngang khi thiếu chỗ.

| Chiều rộng kiểm trên Chromium, đơn vị px | Bố cục bốn thẻ cuối | Kết quả trước và sau khi thu đủ |
|---|---|---|
| 1420, 1440, 1920 | 4 thẻ trên một hàng | 6/6 · [Nợ lớn](large-debt.png) · [Thu đủ](large-1440.png) |
| 761, 768, 901, 1024, 1280, 1419 | 2 hàng, mỗi hàng 2 thẻ | 12/12 · [1024 px](large-1024.png) |
| 320, 375, 390, 430, 760 | Mỗi thẻ một hàng, kể cả ba thẻ đầu | 10/10 · [390 px](large-390.png) |

Chạy `node tests/no47.cjs --t2` với môi trường bên dưới. [Ca 35](../../../tests/no47.cjs#L603-L628) tạo 10.001 đơn tháng 04/2024, mỗi đơn 998.999.999.001 đ trên DB thử. Đối chiếu SQL, GET 200 và Vue trước và sau khi cập nhật các đơn này thành đã thu đủ. Doanh thu luôn là 9.990.998.990.009.001 đ. Nợ từ đúng số đó về 0 đ. [Kiểm tra hiển thị](../../../tests/no47.cjs#L841-L872) chờ phông chữ, đo khung chữ của từng giá trị, đếm số thẻ cùng hàng và kiểm tràn trang. Cả 28 lượt đạt, nằm trong 45 nhóm ban đầu của No14.

Đã thử riêng kỳ 11/2026 với một khách cũ chuyển ngày 01/11 và cùng 10.001 đơn. Dùng bộ kiểm hiển thị trên cả hai trạng thái thu đủ và chưa thu. Chromium 161.0.8219.4, Firefox 157.0 và WebKit 27.2 đều đạt 28/28 lượt mỗi trình duyệt. Đây là lượt bổ sung trên Windows, dùng Playwright 1.66.1 cho Chromium và WebKit, 1.62.1 cho Firefox trong thư mục tạm. Các độ rộng điện thoại được mô phỏng bằng cửa sổ trình duyệt.

## Kiểm thử hồi quy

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

## Đối soát SQL, HTTP và Vue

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

Bốn tập kết quả lần lượt cho gốc so sánh và nợ ngoài kỳ, KPI, lịch tháng tạo bằng CTE đệ quy, xếp hạng theo hàm cửa sổ. SQL đếm lại tổng khách đến cuối từng tháng độc lập với lũy kế PHP. [Bài thử](../../../tests/no47.cjs#L20-L51) so sánh toàn bộ đối tượng JSON kể cả mảng, thứ tự top, tên, mã, ID, tiền và tỷ trọng. Không cộng dãy lũy kế.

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

Số dòng bao gồm hủy lấy từ No11. Cả bốn gốc so sánh là 0, `change` trả bốn `null`. Sau khi chỉ đổi tên KH00001 của U2 và thêm đơn 80.000 chưa thu, U2 có 37 đơn hợp lệ, doanh thu 9.440.000, thu 3.960.000, nợ 5.480.000, ID 25 dẫn đầu. U1 giữ nguyên toàn bộ JSON. Cả hai cùng khớp SQL sau thay đổi.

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

**Quy ước bàn giao sau review**

- Chưa có khách mới thì `conversion = null` và hiện “—” kèm số đã chuyển. Không giới hạn 100%. Chuyển đổi khách cũ được tính theo #47. Chưa có xác nhận của giảng viên cho trường hợp mẫu số 0.
- Tỷ lệ chuyển đổi và tỷ trọng làm tròn 1 chữ số thập phân. Trung bình làm tròn đồng gần nhất, đúng nửa đồng làm tròn lên. Không có đơn thì `average = null`. Gốc so sánh 0 trả `null` theo đề. Gốc dương bằng kỳ hiện tại trả 0%, không mũi tên.
- Cùng doanh thu xếp ID tăng dần. Giữ đơn hợp lệ 0 đồng. Khi doanh thu kỳ 0, `share = null`, hiển thị “—”.
- Tiền cộng trừ bằng DECIMAL và số nguyên PHP 64-bit. Trả số nguyên đồng đến 9.007.199.254.740.991. Tổng lớn hơn dùng chuỗi chữ số không dấu phân cách, Vue đọc `BigInt`. Tệp #45 cần xử lý cả hai kiểu trước khi đổi đơn vị. Đã thử biên `PHP_INT_MAX` bằng PHP CLI. Giá trị lớn hơn 1 đơn vị bị từ chối bằng `OverflowException`. Chưa tạo tập đơn có tổng lớn tới mức đó trong DB.

## Đối chiếu 18 ô của issue

Số ca tham chiếu lượt đầy đủ `--t2 --review-shots` trong [bảng bằng chứng](PR-DRAFT.md#cases). Giữ nguyên checklist trên GitHub. Tại lần đọc này, các ô 1–5 và 8–13 đã được tick, bảy ô còn lại để trống.

| Ô | Yêu cầu | Tệp và ca | Trạng thái |
|---:|---|---|---|
| 1 | Home, mặc định, kiểm tháng | App.vue, Report.vue, report.php · 5, 10, 13–16, 21, 46 | Đạt local |
| 2 | GET, mảng, tiền, ID | api.js, model/report.php, report.js · 3–12, 35 | Đạt local, đã ghi hai kiểu tiền cho #45 |
| 3 | Thẻ 1–3 | model/report.php · 26, 30–32 | Đạt local, Hưng đồng ý cách xử lý mẫu số 0 |
| 4 | Thẻ 4–7 | model/report.php · 26–30, 33, 39–41 | Đạt local |
| 5 | % thay đổi và bảng tháng | Report.vue · 16, 26, 30, 47–58 | Đạt local |
| 6 | Top, tỷ trọng, rỗng | Report.vue, reconcile.sql · 6, 11, 26, 30–34, 36 | Đạt local, Hưng đồng ý quy tắc hòa và 0 đồng |
| 7 | Auth, PDO, lỗi, helper | controller/report.php, api.js · 1, 2, 14, 23, 37–38, 44–45 | Đạt local |
| 8 | Biên tháng, đổi kỳ nhanh | [PHP](../../../tests/php/report.php), [Node](../../../final-frontend/tests/report.test.js) · 13–19, 26, 46 | Đạt local |
| 9 | D chuyển sau khi tạo, tháng trống, gốc 0 | reconcile.sql · 3, 8, 26, 30–32 | Đạt local |
| 10 | Ba đơn, thêm nợ 80.000 | [Tập B](../../../tests/no47.cjs#L473-L553) · 26–29 | Đạt local trên No11 đã ghép |
| 11 | Top, hòa, tách chủ | [Trình duyệt](../../../tests/no47.cjs) · 3–12, 23–25, 30–36 | Đạt local |
| 12 | KT-02, 403, ID, CSRF | no47.cjs · 1–2, 7, 12, 23–25, 37–43 | Đạt local, xóa qua No11 |
| 13 | Mạng, phiên, F5, màn hẹp, HTML | [Mount Vue](../../../final-frontend/tests/session-avatar.test.js) · 5, 10, 17–25, 27, 45 | Đạt local |
| 14 | Hồi quy và hợp đồng | [Mô tả PR](PR-DRAFT.md), ảnh, SQL, test PHP/Node/Playwright | Có bản local |
| 15 | DB thử, dấu nhận diện và dọn | [Môi trường](../../../tests/report-env.cjs), [đọc đồng thời](../../../tests/php/report_snapshot.php) | Đạt cả khi sai dấu và khi có lỗi |
| 16 | Lint, helper, Node, build, CI | [Lệnh và số đạt](PR-DRAFT.md#lenh) | Local đạt, xem CI đúng SHA trên #78 |
| 17 | Bằng chứng theo #40 | [Bảng từng ca](PR-DRAFT.md#cases) | Đã soạn local, phải cập nhật sau mỗi thay đổi |
| 18 | Hưng review, ghép và đóng | [PROGRESS](../../../PROGRESS.md) | Chờ kiểm lại bản tích hợp và ghép PR |

## Kiểm lại sau khi các phụ thuộc đóng

- [x] Xác minh #38, #39, #40 và SHA main. Đối chiếu schema, seed, phiên, App.vue, api.js, session-avatar.test.js và PROGRESS.md trên `8bcdaf1`.
- [x] Nạp DB mới. Đối chiếu lại No9, No11–13, No14, KT-02, KT-07 và phiên nhiều tab. Bộ kiểm #47 dùng No11 trên main cho cả UI và HTTP.
- [ ] Nếu main hoặc bản nháp thay đổi, chạy lại trên SHA tích hợp mới và thay bằng chứng tương ứng.
- [ ] Chốt các quy ước, chạy lại kiểm tra và lưu bằng chứng đúng phiên bản sau mỗi sửa. Kiểm [CRM CI](../../../.github/workflows/ci.yml) trên SHA mới của #47, gồm MySQL 8.4. Docker Desktop chưa có daemon hoạt động trong lượt local này.
- [ ] Hưng review, xử lý góp ý, kiểm lại, ghép khi đạt, ghi link PR, SHA merge, CI và bằng chứng vào sổ rồi mới đánh dấu hoàn thành và đóng issue.
