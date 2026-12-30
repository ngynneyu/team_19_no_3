# PR · No14 Báo cáo của User

Refs #47

**Ngày kiểm 30/12/2026 (UTC+7)** · Uyên (C) phụ trách · Codex chạy local · Chờ Hưng (A) kiểm tra lại. Nhánh `feature/47-report`, nền `7d6117fa47df6f30a71ffbac56c1d95ad5924636` sau #79. Xem SHA và kết quả CI của nhánh trên PR.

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

## Rà soát trước lượt sửa review

- Bản sửa local dựa trên `030955d` của [PR #78](https://github.com/ngynneyu/team_19_no_3/pull/78) giữ tiền và ký hiệu đ cùng dòng. Đã tái hiện lỗi ở 1440 px trước sửa. [Ca 35 và ảnh theo độ rộng](README.md#the-tien) ghi kết quả sau sửa. Đã chạy lại lint PHP, helpers, lịch sử, PHP No14, Node, build, T2 và No14. Lượt kiểm này diễn ra trước commit `af1df80`.
- Cập nhật nền sau #74–77, nạp lại SQL có phiên bản chỉnh sửa đơn. Bộ kiểm No11 nhập ngày dạng DD-MM-YYYY và giữ ngày ISO khi gọi API.
- PHP từng làm tròn 5.004.999.999.999.999 trên 10.000.000.000.000.000 thành 50,1%. Đã dùng số dư nguyên trước khi làm tròn. Kiểm cả hai dấu, ngay dưới ngưỡng, đúng ngưỡng và gần PHP_INT_MAX. Kết quả lần lượt 50,0% và 50,1% ở hai phía ngưỡng dương.
- Vue kiểm lại phiên trước khi hiện cả dữ liệu lẫn lỗi. Node tái hiện HTTP 500 của phiên cũ, sau sửa chỉ hiện số liệu phiên mới. Ca 13 kiểm thêm đổi focus trong khi chọn tháng. Cùng phiên giữ tháng đang nhập và chờ người dùng bấm Xem báo cáo.

## Nội dung và cách mở

Bổ sung [GET báo cáo](../../../final-api/app/controller/report.php), [truy vấn theo chủ](../../../final-api/app/model/report.php), [Home và phiên](../../../final-frontend/src/App.vue), [trang No14](../../../final-frontend/src/components/Report.vue), [client dùng chung](../../../final-frontend/src/services/api.js) và [kiểm tra phản hồi](../../../final-frontend/src/services/report.js). Bảy thẻ, chuỗi 1–24 tháng và top 5 dùng chung dữ liệu. Không đổi schema, seed, helper hoặc cấu hình thật.

- Từ gốc repo cài theo mục lệnh bên dưới, chạy `node tests/no47.cjs --demo`. Vào [Home](http://127.0.0.1:5173/) bằng một [User mẫu hoạt động](../../../database/04_integration.md) → **Báo cáo** hoặc [/#reports](http://127.0.0.1:5173/#reports). Chọn tháng trên lịch tiếng Việt, bấm **Xem báo cáo**, bấm tên khách để xem No9. Nhấn Enter ở terminal để dọn demo.
- [Ví dụ GET](http://127.0.0.1:8000/app/controller/report.php?from=2026-09&to=2026-11) với `from` và `to` đều bắt buộc, dạng `YYYY-MM`. Vue hiển thị `MM/YYYY` trong ô nhập, `MM-YYYY` ở bảng. Mặc định 12 tháng gồm tháng hiện tại theo Asia/Ho_Chi_Minh. Lỗi theo trường ở cả hai phía. Chỉ User hoạt động, ID từ phiên, không nhận chủ từ client. Kết quả `no-store`.
- Môi trường Windows, PHP 8.6.0 x64 / PDO MySQL native prepares, MariaDB 10.4.32, Node 26.14.0, npm 11.21.3, Vue 3.5.47, Vite 8.4.1, Playwright 1.66.1, Chromium 156.0.8078.4. Cùng hostname `127.0.0.1`. Trình duyệt T2 dùng headless shell theo lockfile. No14 dùng cửa sổ với locale `en-US` để bắt lỗi tiếng Anh.
- [Runner CLI](../../../tests/report-env.cjs) tạo bản sao API tạm cổng 8000, DB `test47` trên instance riêng cổng 33447, Vue cổng 5173. Vue và PHP dùng cùng No11 đã ghép trong [#72](https://github.com/ngynneyu/team_19_no_3/pull/72) và phần tích hợp [#73](https://github.com/ngynneyu/team_19_no_3/pull/73). [No11](http://127.0.0.1:5173/#orders) gọi [orders.php](http://127.0.0.1:8000/app/controller/orders.php).
- Dấu nhận diện gồm datadir ngẫu nhiên khớp CLI và PHP, đúng tên DB, FK 1 và +07:00. Kiểm tra trước tạo DB và trước nạp. Thử sai dấu phải dừng. Nạp DB trống utf8mb4 theo 01 → 02 → test 02 → 03 → test 03 → test 04 trong cùng tháng. Kết quả `3 2 1 3 0`, `PASS 6 1 5 1 15`, `PASS 12 5 14 8`. Seed 1/4/48/96/48 theo thứ tự Admin/User/khách/đơn/lịch sử. Sau đó mới thêm dữ liệu riêng. Bộ thử đóng Chromium, dừng tiến trình con và dọn datadir, phiên, bản sao cùng build tạm trong `finally`. Không tắt FK, không xóa bảng để làm lại.
- [SQL độc lập](reconcile.sql) cho #50 và [bảng sai lệch hai User](README.md). Trong demo có thể dùng `SOURCE docs/testing/issue-47-no14/reconcile.sql` ở mysql CLI của DB thử. Khách D và các User bổ sung chỉ được tạo khi chạy test.

<a id="json"></a>
## JSON cho #45

HTTP 200, `GET report.php?from=2026-09&to=2026-11`, User thử B trước khi thêm nợ ngoài kỳ. Đã lược toàn bộ header phiên.

```json
{
  "success": true, "code": 200, "message": "OK",
  "data": {
    "months": ["2026-09", "2026-10", "2026-11"],
    "kpi": {
      "total_customers": 6, "new_customers": 2, "converted": 1, "conversion": 50,
      "orders": 2, "revenue": 500000, "paid": 350000,
      "debt": 150000, "debt_count": 1, "average": 250000,
      "change_direction": { "total_customers": 1, "new_customers": 1, "revenue": -1, "orders": -1 },
      "change": { "total_customers": 50, "new_customers": 100, "revenue": -16.7, "orders": -50 }
    },
    "new_customers": [1, 0, 1], "converted": [1, 0, 0], "total_customers": [5, 5, 6],
    "revenue": [200000, 0, 300000], "paid": [50000, 0, 300000], "orders": [1, 0, 1],
    "top_customers": [
      { "id": 52, "code": "KH00004", "name": "Khách D", "orders": 2, "revenue": 500000, "share": 100 }
    ]
  },
  "errors": {}
}
```

Sáu mảng chung chỉ số tháng, không cộng các số lũy kế. Tỷ lệ là phần trăm làm tròn đến một chữ số thập phân. Tiền nguyên đồng, trung bình làm tròn đồng gần nhất. Tổng vượt `Number.MAX_SAFE_INTEGER` được trả dưới dạng chuỗi chữ số, ví dụ `"9990998990009001"`, hiển thị bằng `BigInt`. Khi không có mẫu số, các tỷ lệ hoặc trung bình tương ứng là `null`. Giữ số đã chuyển, không chặn 100%. Giữ đơn 0 đồng, xếp ID tăng dần nếu hòa. Xem phần xử lý review để biết các quy ước Hưng đã xác nhận.

HTTP 422 khi User gọi `GET report.php` bỏ cả hai tháng.

```json
{"success":false,"code":422,"message":"Vui lòng kiểm tra kỳ báo cáo.","data":null,"errors":{"from":"Hãy chọn từ tháng.","to":"Hãy chọn đến tháng."}}
```

HTTP 403 khi thiếu phiên, sau logout hoặc khóa.

```json
{"success":false,"code":403,"message":"Vui lòng đăng nhập lại.","data":null,"errors":{"reason":"session_required"}}
```

HTTP 403 với Admin.

```json
{"success":false,"code":403,"message":"Vui lòng đăng nhập bằng tài khoản User.","data":null,"errors":{"reason":"wrong_role"}}
```

<a id="lenh"></a>
## Kiểm thử hồi quy

Các khối biến môi trường NO39, NO37 và NO40 chạy lần lượt trong ba tiến trình PowerShell riêng, cùng MARIADB_BIN và PW_EXECUTABLE_PATH. Dùng `--review-shots` để chỉ ghi ảnh của FIX-01–03. Không thêm tùy chọn này nếu chỉ cần kiểm tra.

Từ gốc worktree trong PowerShell 7. Nếu đã cài Chromium cửa sổ đúng lockfile thì bỏ biến `PW_EXECUTABLE_PATH`. Lượt có `--t2` tự gọi `npm --prefix tests run test:t2` sau khi PHP và DB sẵn sàng. Cần có headless shell theo lockfile. Không chạy các lượt chiếm cùng cổng song song.

```powershell
Get-ChildItem final-api,tests/php -Recurse -Filter *.php | ForEach-Object {
    php -l $_.FullName
    if ($LASTEXITCODE) { throw $_.FullName }
}
php tests/php/helpers.php
php tests/php/customer_activity.php
php tests/php/customer_activity_model.php
php tests/php/report.php
php tests/php/reminders.php
Push-Location final-frontend
npm ci
node --test --test-forbid-only "tests/**/*.test.js"
npm run build
Pop-Location
npm ci --prefix tests
$env:MARIADB_BIN = 'D:/xampp/mysql/bin'
$env:PW_EXECUTABLE_PATH = "$env:LOCALAPPDATA/ms-playwright/chromium-1248/chrome-win64/chrome.exe"
$env:NO39 = '1'
node tests/no35.cjs
Remove-Item Env:NO39
$env:NO35_IPV4 = '1'
$env:NO37 = '1'
node tests/no35.cjs
Remove-Item Env:NO35_IPV4, Env:NO37
$env:NO40 = '1'
node tests/no35.cjs
Remove-Item Env:NO40
node tests/no48.cjs --t2
node tests/no47.cjs --t2
git diff --check
git diff -- PROGRESS.md
git status --short
```

| Kiểm tra | Kết quả local |
|---|---|
| Lint PHP, helper, lịch sử, rollback, [No14](../../../tests/php/report.php) | 57/57 tệp, 116/116, 29/29, 3/3, 71/71 và PHP Nhắc việc 9/9 |
| Cài theo hai lockfile, [Node](../../../final-frontend/tests/report.test.js) gồm [mount Vue](../../../final-frontend/tests/session-avatar.test.js), build | 2/2, 370/370, 0 bỏ qua, Vite đạt |
| SQL và [T2](../../../tests/t2/t2.spec.js) | 3/3, 5/5 trong mỗi lượt #47 và #48 |
| [Home](../../../tests/no48.cjs) | 51/51, gồm ca 36 kiểm trang Báo cáo |
| [No11 và No12/13](../../../tests/no35.cjs), [bổ sung #40](../../../tests/no40/index.cjs) | 87/87, 132/132, 74/74 trước đồng bộ. Xem lượt mới trên PR |
| [No14](../../../tests/no47.cjs) trên DB thử với No11 đã ghép | 58/58 nhóm, gồm 13 nhóm mới |
| Kiểm thay đổi | `git diff --check` đạt. Đã kiểm tra cả ảnh minh chứng |

Ngày 28/12 trên `974a72f` đã chạy thử `node tests/no47.cjs --demo` từ đăng nhập User 1 đến Báo cáo trên Chromium tiếng Việt. Tại `/#reports` có 7 thẻ, 5 tên mở No9, 12 dòng từ 01-2026 đến 12-2026. Thoát demo bằng Enter, tiến trình trả mã 0.

Cùng lượt 28/12 kiểm thêm trên demo với User 2 ở 390 × 844 px, ngôn ngữ trình duyệt en-US. Mở Home → Báo cáo, kiểm 7 thẻ, top 5, 12 hàng và lịch Tháng 1 đến Tháng 12. Đặt Từ tháng bằng Đến tháng rồi bấm Xem báo cáo. Cả Firefox 157.0 và WebKit 27.2 đều còn đúng 1 hàng `12-2026`, doanh thu 780.000 đ, không tràn trang hay lỗi JavaScript. Hai lượt này nằm ngoài 45 nhóm Chromium. WebKit dùng Playwright 1.66.1. Với Firefox đã cài, 1.66.1 không đọc được trang đăng nhập nên đã chạy lại thành công bằng Playwright 1.62.1 sẵn có trên máy. Không đổi lockfile.

Kiểm thêm 4/4 biên số nguyên ở PHP CLI. Dùng trực tiếp hai hàm chuyển đổi để kiểm ngưỡng mà không cần tạo hàng triệu đơn. Ca 35 bên dưới kiểm chuỗi tiền lớn từ DB tới Vue.

```powershell
php -r '
require "final-api/app/model/report.php";
$i = new ReflectionMethod(ReportModel::class, "integer");
$j = new ReflectionMethod(ReportModel::class, "jsonAmount");
if ($i->invoke(null, "9223372036854775807") !== PHP_INT_MAX ||
    $j->invoke(null, 9007199254740991) !== 9007199254740991 ||
    $j->invoke(null, 9007199254740992) !== "9007199254740992") exit(1);
try { $i->invoke(null, "9223372036854775808"); exit(2); }
catch (OverflowException $e) { echo "4/4 PHP and JS bounds OK\n"; }'
```

<a id="cases"></a>
## Đối soát SQL, HTTP và Vue

### Bằng chứng theo mẫu #40

Số thứ tự theo dòng PASS. Giữ số thứ tự 1–45 của các ca cũ. Các trường hợp chặn mạng, giữ phản hồi, trả HTML/JSON hỏng và 403 đến chậm chỉ kiểm xử lý lỗi. Đối soát nghiệp vụ dùng GET thật, DB thật và [SQL riêng](reconcile.sql). Trong các hàng kiểm trực tiếp HTTP, cột thực tế ghi rõ nếu không có thao tác Vue.

| Ca | Dữ liệu và bước thực hiện | Mong đợi | Thực tế trên Vue, HTTP và DB | Kết quả và minh chứng |
|---|---|---|---|---|
| 1 | Guest gọi thiếu kỳ, preflight và thử 3 phương thức ghi | Kiểm quyền trước lọc, chỉ GET | HTTP 403 session_required, OPTIONS 204 đúng origin, POST/PUT/DELETE 405. Không ghi | Đạt [HTTP](../../../tests/no47.cjs#L187-L193) |
| 2 | Admin mở Home rồi nhập #reports | Không có menu, không hủy phiên tab khác | Home không có Báo cáo, URL về đăng nhập, GET 403 wrong_role. GET phiên vẫn là Admin | Đạt [quyền](../../../tests/no47.cjs#L194-L203) |
| 3, 8 | U1 rồi U2, GET 01–12/2026 kèm user_id của chủ kia | Mỗi chủ 24 khách, 12 chuyển, 36/48 đơn | JSON 200 khớp toàn bộ SQL, doanh thu 9.360.000, thu 3.960.000, nợ 5.400.000. Mỗi chủ có 48 dòng gồm hủy | Đạt [seed](../../../tests/no47.cjs#L204-L222) |
| 4, 9 | Hai chủ lọc 01/01–31/12/2026 trên No11, đi hết 5 trang cỡ 10 rồi 3 trang cỡ 20 | Tổng không đổi, không thiếu hoặc lặp ID | Mã đơn từng trang trên Vue khớp API 200. Mỗi cỡ đủ 48 ID, gồm 12 hủy. Tổng 9.360.000, thu 3.960.000, nợ 5.400.000 | Đạt [trang 3/3](orders-page.png) · [kiểm từng trang](../../../tests/no47.cjs#L223-L243) |
| 5, 10 | Home U1 và U2 → Báo cáo → F5 | Đối chiếu nợ Home rồi tự tải đủ 12 tháng | 24 đơn nợ, 5.400.000 đ, GET 200, 7 thẻ, 12 dòng đúng từng ô theo SQL, 2 mới, 1 chuyển, 3 đơn mỗi tháng, lũy kế 2 tới 24 | Đạt [desktop](desktop.png) |
| 6, 11 | Bấm 5 tên từng chủ, Back | ID tăng khi hòa, sang đúng khách | U1 ID 1,3,5,7,9. U2 ID 25,27,29,31,33. No9 HTTP 200 và Vue khớp mã, tên, 3 đơn hợp lệ, 780.000, tỷ trọng No14 8,3% | Đạt [10 link](../../../tests/no47.cjs#L258-L271) |
| 7, 12 | Tráo 1 và 25 trên URL, GET No9 và DELETE khách có CSRF | Ẩn khách ngoài chủ | Vue báo không tìm thấy, GET và DELETE 404. Đối soát theo chủ vẫn khớp | Đạt [KT-02](../../../tests/no47.cjs#L272-L279) |
| 13 | Trình duyệt tiếng Anh, mở lịch, đổi năm, chọn Tháng 2 rồi nhập 13/2024 | Nhãn Việt và lỗi tại ô | Lịch hiện Tháng 1–12, ô 02/2025, sai tháng báo MM/YYYY. Bảng hiển thị 09-2026 | Đạt [lịch](month-picker.png) |
| 14 | 14 GET trực tiếp thiếu, mảng, 00/13, ngày đủ, rác, ngược, tương lai, 25 tháng | 422 theo trường | Mỗi lần trả 422 và data null, chỉ đúng khóa lỗi, không có dữ liệu báo cáo | Đạt [HTTP](../../../tests/no47.cjs#L300-L314) |
| 15 | Vue thiếu từng ô, cả hai, ngược, tương lai và 25 tháng | Chặn tại ô | Đủ 6 bộ thông báo, 0 GET, không giữ bảng cũ | Đạt [Vue](../../../tests/no47.cjs#L315-L329) |
| 16 | Xem 1, 24 tháng và 12/2023–02/2024 | Đủ mốc, không mũi tên khi bằng nhau | GET 200, Vue và SQL trùng từng dòng. Doanh thu tháng cuối bằng tháng trước, 0% | Đạt [biên](../../../tests/no47.cjs#L330-L339) |
| 17–18 | Giữ A 12 tháng, gửi B 1 tháng rồi thả A dạng 200 hoặc 403 | Chỉ B được cập nhật | B hiện 1 dòng, 780.000 theo GET thật, không bị A ghi đè hoặc chuyển đăng nhập. Node kiểm cả khi không thể hủy HTTP | Đạt [đổi kỳ](../../../tests/no47.cjs#L341-L372) |
| 19 | Thử lại cùng kỳ khi chưa nhận header. Tiếp đó giữ A, bỏ trống từ tháng rồi gửi lại | Hủy A, không dùng kết quả cũ | Lượt thử lại hiện 780.000 đ. Sau khi sửa sai hiện lỗi from, không còn thẻ khi thả A | Đạt [lọc sai](../../../tests/no47.cjs#L373-L388) |
| 20 | Ngắt mạng, 503, HTML 403, JSON hỏng, thiếu mảng, thử lại từng lần | Hiện lỗi tải an toàn, không coi là rỗng | 5 lần ẩn thẻ, không lộ nội dung lỗi, cả 5 GET lại 200 đúng 1 tháng | Đạt [lỗi đường truyền](../../../tests/no47.cjs#L390-L407) |
| 21 | Đảo kỳ trên đường tới PHP | Bắt lỗi server trên Vue | PHP 422 thật, hiện “Từ tháng phải trước hoặc bằng Đến tháng.” cạnh from | Đạt [422](../../../tests/no47.cjs#L408-L411) |
| 22 | Mất kết nối session.php khi focus, Thử lại | Ẩn tài khoản chưa xác minh | Không còn workspace. Khi kiểm phiên thành công, GET lại đúng kỳ 1 tháng | Đạt [phiên](../../../tests/no47.cjs#L412-L421) |
| 23 | KH00001, thay tên và thêm đơn 80.000 chỉ U2 | Tách ID, top, nợ và chuỗi | GET U2 9.440.000, nợ 5.480.000. U1 không đổi. So đầy đủ JSON hai chủ với SQL | Đạt [SQL](../../../tests/no47.cjs#L423-L443) |
| 24 | Giữ GET U1, logout tab 2 rồi đăng nhập U2, thả GET | Ẩn U1, tên chứa HTML là text | Sau logout 403 session_required. Vue khớp GET U2, không tạo thẻ img, không hiện lại U1 | Đạt [hai tab](../../../tests/no47.cjs#L444-L463) |
| 25 | Giữ phản hồi U2, đổi sang U1 qua HTTP rồi thả phản hồi, không phát sự kiện tab | Chỉ dùng phiên vừa xác minh | Vue khớp toàn bộ GET và SQL U1. Tên, doanh thu, nợ U2 không hiện lại. Node còn thử 403 cũ và đổi phiên liên tiếp | Đạt [dấu phiên](../../../tests/no47.cjs#L464-L470) |
| 26 | Tập B, 4 khách đầu kỳ, 1 mới và 4 đơn 600.000 kỳ trước. D có 2 lịch sử, đơn 2 × 100.000 thu 50.000, 300.000 đủ, 90.000 hủy. Ngày tạo đơn khác tháng đặt | 6 khách, 2 mới, 1 chuyển. Không nhân dòng | Vue, GET 200 và SQL đúng mẫu JSON trên. No9 D có 2 đơn, No11 lọc D có 3. Tính khách tại S và 23:59:59 cuối kỳ, loại khách tại E | Đạt [kỳ B](three-months.png) |
| 27 | Xem B tại 320, 375, 390, 430, 768, 1024 và 1440 px | Đúng ô, không tràn trang | 7 độ rộng giữ thẻ và các ô trùng dữ liệu đã đối soát. Trên điện thoại mỗi dòng có nhãn | Đạt [390 px](mobile.png) |
| 28 | Thêm đơn chưa thu 80.000 ngày 01/12 tại E | Chỉ nợ và số đơn nợ thay đổi | Vue, GET và SQL đều là 230.000 trên 2 đơn. Mọi giá trị khác trùng B | Đạt [ngoài kỳ](../../../tests/no47.cjs#L532-L538) |
| 29 | Lọc No11 trên Vue và HTTP từ 01/09 tới 30/11, gồm cả hai ngày biên | 3 dòng gồm hủy, nợ theo kỳ | 200, Vue và API cùng doanh thu 500.000, thu 350.000, nợ 150.000. SQL xác nhận 80.000 nằm ngoài kỳ, No14 vẫn nợ 230.000 | Đạt [ảnh](orders-filter.png) · [No11](../../../tests/no47.cjs#L539-L547) |
| 30 | Chọn riêng 10/2026 sau kỳ B | Trống, giữ lũy kế và nợ | Vue hiện đúng câu trống, 1 dòng 10-2026, 5 khách, 230.000 nợ, chuyển đổi và trung bình null, top rỗng | Đạt [ảnh trống](empty.png) |
| 31 | Tháng 1 chỉ hủy, tháng 2/2024 có hai khách cũ chuyển ngày 01 và 29, không khách mới | Không chia 0, vẫn hiện số chuyển | SQL và GET khớp. Tháng 1 không đơn hợp lệ, tháng 2 hiện “—” và 2 khách đã chuyển, không báo trống | Đạt [nhuận](../../../tests/no47.cjs#L556-L576) |
| 32 | Thêm 1 Lead cuối ngày 29/02 | Tỷ lệ trên 100% | Vue, GET và SQL đều 200%, top rỗng, kỳ có dữ liệu | Đạt [tỷ lệ](../../../tests/no47.cjs#L577-L581) |
| 33 | Một đơn 0 đồng tháng 3 | Đếm đơn, không chia 0 | Trung bình 0 đ, 1 đơn, có khách trong top, tỷ trọng null trên GET và “—” trên Vue | Đạt [giá 0](../../../tests/no47.cjs#L582-L587) |
| 34 | 5 rồi 6 khách, hòa hạng 5 và có khách chỉ hủy | Chia trên tổng trước LIMIT | GET, bảng và SQL đúng thứ tự. KH00008 hạng 5 từ 11,1% về 10%, lặp lại không đổi | Đạt [top](../../../tests/no47.cjs#L588-L602) |
| 35 | Xem 10.001 đơn × 998.999.999.001 đ tháng 04/2024, thử 14 độ rộng rồi thu đủ và kiểm lại | Đủ từng đồng và ký hiệu đ trên một dòng, không tràn thẻ | SQL, GET và Vue giữ 9.990.998.990.009.001 đ doanh thu, trung bình 998.999.999.001 đ, nợ từ bằng doanh thu về 0 đ. Đúng bố cục 4/2/1 cột | Đạt [28/28 lượt và ảnh](README.md#the-tien) · [Kiểm thử](../../../tests/no47.cjs#L603-L628) |
| 36 | Đặt tên cũ chỉ chứa BOM và khoảng trắng | Vẫn mở được liên kết top | GET và SQL giữ tên gốc, Vue hiện mã KH00001 làm nội dung liên kết No9 | Đạt [tên trống](../../../tests/no47.cjs#L629-L632) |
| 37 | Admin khóa tài khoản qua users.php khi đang xem rồi User gửi lại | Mất quyền ngay | users.status = 2. Vue về login, GET 403 session_required | Đạt [khóa](../../../tests/no47.cjs#L633-L640) |
| 38 | Mở khóa qua Admin, dùng phiên thứ hai còn giữ từ trước khi khóa, sau đó đăng nhập lại | Không khôi phục quyền của phiên cũ | session_version tăng. GET cũ 403 session_required, sau đăng nhập GET 200 khớp SQL | Đạt [mở khóa](../../../tests/no47.cjs#L633-L646) |
| 39 | No12 tạo đơn cho Lead, thử thiếu CSRF và tạo thật 2 × 100.000 thu 50.000 | Chuyển Lead 1 lần | Thiếu CSRF 403. Tạo trên Vue thành công. No9, No14, SQL và No11 trên Vue lẫn HTTP khớp 200.000 / 50.000 / 150.000, có converted_at | Đạt [tạo](../../../tests/no47.cjs#L648-L685) |
| 40 | No13 đổi số lượng 3 và thu đủ | 300.000, nợ 0 | Vue, GET No9/14, SQL và No11 trên Vue lẫn HTTP cùng doanh thu và thu 300.000. Mốc chuyển giữ nguyên | Đạt [sửa](../../../tests/no47.cjs#L659-L685) |
| 41 | No13 chuyển đơn sang hủy | No14 không tính đơn, không đảo chuyển đổi | 0 đơn hợp lệ, doanh thu, thu và nợ đều 0. No11 trên Vue và HTTP còn 1 dòng hủy. No9 và DB giữ converted_at | Đạt [hủy](../../../tests/no47.cjs#L659-L685) |
| 42 | Thử xóa đơn hủy thiếu CSRF, sai chủ, sai dấu phiên rồi bấm Xóa trên No11 đúng chủ | 403, 404, 409, 200 | Đúng bốn mã. No11 hết dòng. Mở lại No14 và so SQL còn 1 chuyển đổi, No9 giữ mốc | Đạt [xóa](../../../tests/no47.cjs#L688-L700) |
| 43 | No11 trên Vue xóa đơn 300.000 của D | Giảm đúng tổng kỳ B | No11 còn 2 dòng, thu 50.000. Vue No14, GET No9/14 và SQL cùng 200.000 doanh thu, No14 nợ 230.000 | Đạt [đối soát](../../../tests/no47.cjs#L701-L764) |
| 44 | Đặt phiên đọc READ COMMITTED, sau SELECT đầu của model ghi thêm 12.345 từ CLI khác | Báo cáo đang đọc giữ nguyên | PHP CLI vẫn giống JSON seed U1, GET tiếp theo và SQL lên 9.372.345 doanh thu, 5.412.345 nợ | Đạt [hai kết nối](../../../tests/php/report_snapshot.php) |
| 45 | Trỏ bản sao thử vào DB không tồn tại, khôi phục và Thử lại | Không lộ SQL, không giữ số cũ | PHP 500 thật, data null, không tên DB/trace, Vue ẩn thẻ và yêu cầu xác minh lại phiên. Đối chiếu lại dấu và GET đúng dữ liệu ca 44 | Đạt [phục hồi](../../../tests/no47.cjs#L765-L779) |
| 46 | Qua tháng 11, năm mới, tháng 2 thường và nhuận | Cả hai ô dùng tháng Việt Nam | Chọn được tháng mới, giữ nháp, chặn tương lai. Enter và lịch cùng 780.000 đ | Đạt [Clock](../../../tests/no47.cjs#L708-L758) |
| 47–57 | Hai gốc 0, bằng nhau, ±1, giảm hết, tăng 50%, giảm 16,7%, ba biên làm tròn | Dấu theo gốc, màu theo chiều | —, —, 0%, ▲ 0%, ▼ 0%, ▼ -100%, ▲ 50%, ▼ -16,7%, ▲ 0%, ▲ 0,1%, ▼ -0,1% | Đạt [11 cặp](../../../tests/no47.cjs#L783-L812) |
| 58 | Tháng 2 nhuận, gốc 3 đ, thêm đơn đúng E | 101 đơn, doanh thu bằng đã thu 99.999.999.999.998 đ, nợ 500 đ | BigInt, SQL, HTTP và Vue khớp 3.333.333.333.333.166,7% | Đạt [đối chiếu](../../../tests/no47.cjs#L814-L833) |

## Phần còn chờ xác nhận

- [#38](https://github.com/ngynneyu/team_19_no_3/issues/38), [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) và [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) đã đóng. #40 xác nhận phần trên máy Uyên. Đã kiểm lại No9, UI và API No11, No12/13, SQL, KT-02 và KT-07 trên nền mới. Lượt thử API riêng ngày 27/12 tại `94267e4` chỉ lưu làm lịch sử.
- [CI nền](https://github.com/ngynneyu/team_19_no_3/actions/runs/52674560601) đạt trên `8bcdaf1`. Đã thêm [bước PHP No14](../../../.github/workflows/ci.yml) để chạy khi có PR. Nếu main đổi hoặc có chỉnh sửa sau review, nạp DB mới và chạy lại các bộ ở trên.
- Cần kiểm CI đúng SHA của #47, không dùng CI của nhánh khác. Chưa kiểm MySQL 8.4 trên máy này vì Docker daemon không hoạt động. Chưa kiểm điện thoại vật lý, đã kiểm màn hẹp bằng Chromium, Firefox và WebKit. Chưa tạo tập đơn có tổng vượt giới hạn PHP 64-bit trong DB. Kiểm trực tiếp giới hạn trong PHP CLI đã đạt.
- [18 mục và danh sách kiểm lại](README.md) · [PROGRESS](../../../PROGRESS.md). Hưng review, xử lý góp ý, kiểm lại trên SHA mới, chỉ đánh dấu khi ghép và có đủ bằng chứng.
