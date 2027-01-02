# No14 · #45 · Biểu đồ và đối soát

**02/01/2027 · Giai đoạn B · Bản nháp local.** Uyên phụ trách, Hưng review. Nhánh `feature/45-report-charts` được cập nhật tới main `c02cd29c3c7d1a2e85e0e520fdad5ca08bd49422`. [PR nháp](PR-DRAFT.md) · [PROGRESS](../../../PROGRESS.md) · [Hồ sơ giai đoạn A](PHASE-A.md).

## Điều kiện triển khai

Ngày 02/01, API GitHub trả 7/7 phụ thuộc đã đóng. #45 đang mở và nhãn `blocked` đã được gỡ (còn `member-C`, `T5`, `NC`). Quy định nhóm cho phép triển khai sau khi BB của Uyên đã ghép và #49 xác nhận BB chung ổn định.

| Phụ thuộc | Bằng chứng |
|---|---|
| #38 · No9 | Đóng, [PR #69](https://github.com/ngynneyu/team_19_no_3/pull/69) đã ghép |
| #39 · No11 | Đóng, [PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72) đã ghép |
| #40 · T4 | Đóng, tích hợp trước T5. [PR #77](https://github.com/ngynneyu/team_19_no_3/pull/77) |
| #47 · Báo cáo | Đóng, [PR #78](https://github.com/ngynneyu/team_19_no_3/pull/78) ghép tại `fb79289`, gồm bố cục thẻ tiền responsive |
| #48 · Home | Đóng, [PR #79](https://github.com/ngynneyu/team_19_no_3/pull/79) ghép tại `7d6117f` |
| #49 · Hồi quy | Đóng, xác nhận BB trên `bd5b78a`, [hồ sơ đã ghép #84](https://github.com/ngynneyu/team_19_no_3/pull/84) |
| #50 · Đối soát | Đóng, [PR #82](https://github.com/ngynneyu/team_19_no_3/pull/82) ghép tại `2bd0727`. Bộ đọc đã cộng bằng BigInt |

[CI của main c02cd29](https://github.com/ngynneyu/team_19_no_3/actions/runs/53319890959) đạt 5/5. Kết quả CI này thuộc main. Thay đổi của #45 đang ở local.

## Triển khai

- Home User → Báo cáo `#reports` → lọc kỳ. [Report.vue](../../../final-frontend/src/components/Report.vue) cấp cùng kết quả GET đã xác minh kỳ và phiên cho [ReportCharts.vue](../../../final-frontend/src/components/ReportCharts.vue). Bảng tháng giữ vai trò đọc số liệu bằng văn bản.
- [Cấu hình biểu đồ](../../../final-frontend/src/services/reportCharts.js) có hai cột nhóm và hai đường. Tháng dùng đúng thứ tự API. Tiền chỉ đổi sang triệu ở lớp vẽ. Tooltip dùng số đồng gốc và giữ tới sáu chữ số thập phân của đơn vị triệu, kể cả khi tọa độ canvas cần làm tròn.
- Vite đóng gói bản UMD [Chart.js 4.4.1](../../../final-frontend/src/assets/chartjs/chart.umd.js) từ bản npm chính thức. [Giấy phép MIT](../../../final-frontend/src/assets/chartjs/LICENSE.md). SHA-256 `74401d738dd3e03ee5dfb3b6841210fe2c4ead8a960c4011ca4ba0b78a9fd8f3`. Tệp build dùng URL tương đối dưới `base: './'` và được nạp khi có báo cáo phát sinh, hỗ trợ demo offline. Nếu thư viện hay canvas lỗi, thử lại ngay trong khối biểu đồ.
- Hủy instance khi dữ liệu bị vô hiệu, phiên đổi hoặc route rời màn. Kỳ rỗng dùng thông báo BB duy nhất. Thẻ, bảng tháng và top 5 vẫn hiện.

## Chạy lại

PowerShell tại gốc worktree (Windows PowerShell 5.1 chạy được `run.cjs --live`, `tests/no47.cjs` và `check-series.cjs`; PowerShell 7 / `pwsh` cần cho cờ `--t2` của `tests/no47.cjs`). Lượt chạy dùng PHP 8.6.0, MariaDB 10.4.32 với FK bật và múi giờ +07:00, Node 26.14.0, Vue 3.5.47, Playwright 1.66.1. Cần các cổng loopback 5173, 8000, 33447 trống. Dùng `MARIADB_BIN` nếu thư mục cài khác mặc định `D:/xampp/mysql/bin`. Nếu cần, trỏ `PW_EXECUTABLE_PATH` tới Chromium cửa sổ cho bộ #47.

```powershell
npm ci --prefix final-frontend
npm ci --prefix tests
node tests/no45/run.cjs
node tests/no45/check-series.cjs --integrated
```

`run.cjs --live` chỉ chạy ca đối soát #45. Thêm `--record` để thay hồ sơ trong `integrated/` sau khi thành công. Dùng môi trường DB thử của #47 với CLI và PDO trùng datadir, tên DB, FK và múi giờ. Runner thử sai dấu trước khi nạp. Các ca sửa đơn chỉ tác động dữ liệu giả trong lượt chạy. Môi trường đóng tiến trình và dọn bản sao sau cả thành công lẫn lỗi. SQL dùng trực tiếp [05_reconcile.sql đã ghép](../../../database/tests/05_reconcile.sql), SHA-256 `c113c67f957d53f612945572b39f957cf50968b0f57123859f4f808385ecc46b`.

## Bằng chứng tích hợp

- [Log](integrated/checks.txt) · [SQL, JSON, Vue và dataset từng điểm](integrated/series.tsv) · [Dữ liệu thô đã lọc](integrated/observations.json).
- [Bốn biểu đồ và tháng giữa trống](integrated/three.png) · [User A](integrated/pair-a.png) · [User B](integrated/pair-b.png) · [Kỳ rỗng](integrated/empty.png).
- [Tooltip chuột](integrated/tooltip-1440.png) · [Tooltip sau khi chạm](integrated/tooltip-390.png) · [390 px](integrated/mobile.png) · [Tổng 10.001 đơn](integrated/large.png).

## Bám 15 ô của #45

| Ô | Yêu cầu | Bằng chứng |
|---|---|---|
| V1 | Một GET, hai cột nhóm, hai đường | [Runner và kiểm instance](../../../tests/no45/live.cjs) |
| V2 | Sáu chuỗi, đồng và triệu | [Bảng từng điểm](integrated/series.tsv) |
| V3 | Gốc 0, màu, chú giải, tooltip, rỗng | [Bộ kiểm cấu hình và giao diện](../../../tests/no45/charts.cjs) |
| V4 | Destroy, tạo lại, bảo toàn BB | [Ca vòng đời](PR-DRAFT.md#vong-doi) |
| V5 | Chủ phiên, phân quyền, JOIN | [Ca KT-02](PR-DRAFT.md#kt-02) |
| T1 | Mặc định, 1/24 tháng, kỳ sai, yêu cầu cũ | [Log](integrated/checks.txt) |
| T2 | Hai User, tháng trống, kỳ rỗng, 2 và 0,5 triệu | [Bảng từng điểm](integrated/series.tsv) |
| T3 | Đổi kỳ và phiên, ảnh và màn hẹp | [Ca vòng đời](PR-DRAFT.md#vong-doi) · [Ảnh 390 px](integrated/mobile.png) |
| T4 | 403, sai chủ, SQL trước/sau | [Ca KT-02](PR-DRAFT.md#kt-02) |
| T5 | Vue → PHP → DB, tải, lỗi, thử lại, F5 và CSRF | [Log](integrated/checks.txt) |
| B1 | HTTP, tham số và JSON | [Mô tả PR](PR-DRAFT.md#http) |
| B2 | Hồi quy và an toàn DB thử | [Runner](../../../tests/no45/run.cjs) · [Môi trường](../../../tests/report-env.cjs) |
| B3 | Lint, helpers, Node, build và CI | [Kết quả theo nền](PR-DRAFT.md#kiem-thu) |
| B4 | SHA, môi trường, từng ca và ảnh | [PR nháp](PR-DRAFT.md) |
| B5 | Hưng review, ghép và đóng | Chờ Hưng review và kết quả sau ghép |

Sau khi ghép, chạy lại nhóm liên quan của #49 ở cùng SHA gồm Home và phiên, No9–No14, KT-02/07. Ghi PR, SHA ghép, CI và hồ sơ vào PROGRESS trước khi đóng #45. Bàn giao trạng thái NC cho #52.
