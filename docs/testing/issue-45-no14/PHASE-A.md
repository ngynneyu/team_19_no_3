# No14 · #45 · Đối soát dữ liệu đầu vào

> Hồ sơ lịch sử ngày 30/12/2026. Xem [bản tích hợp hiện tại](README.md) để chạy lại. Các lệnh runner trong hồ sơ này áp dụng cho phiên bản giai đoạn A.

**30/12/2026 · Giai đoạn A · Chờ triển khai NC.** Codex chạy tại máy, Uyên phụ trách, Hưng chưa review. [#45](https://github.com/ngynneyu/team_19_no_3/issues/45) còn mở, giữ nhãn `blocked`. Chưa cài hay nạp Chart.js, chưa có component, cấu hình vẽ hoặc demo. Tất cả ảnh dưới đây là báo cáo bắt buộc (BB).

**21/21 lượt, 95 dòng tháng, 570/570 điểm khớp** giữa SQL #50, GET #47 và bảng Vue. Mỗi lượt cũng kiểm bảy thẻ, top 5 và đường dẫn khách. **Bộ đọc JavaScript nháp #50 đạt 20/21 lượt.** Ca `large` được đối chiếu bằng `BigInt` trên cùng kết quả SQL sau khi bộ đọc báo lỗi. [Bảng từng điểm](series.tsv) · [Dữ liệu đối chiếu](observations.json) · [Kết quả chạy đã lọc](checks.txt) · [Mô tả PR và ma trận ca](PHASE-A-PR.md) · [Tiến độ](../../../PROGRESS.md).

## Nguồn và điều kiện

Kiểm lại lúc 16:32 ngày 30/12/2026 (UTC+7) bằng GitHub và `git fetch origin`. [#45](https://github.com/ngynneyu/team_19_no_3/issues/45) còn 15 ô mở. **3/7 phụ thuộc đã đóng**. #45 và #49 chưa có bình luận xác nhận. Các kết quả CI dưới đây chỉ áp dụng cho từng SHA, chưa bao gồm bản ghép thử hay diff #45.

Nhánh `feature/45-report-charts` vẫn ở `aaa49a0a8320159b056f132227e910e7e95323c2`, chưa commit. Bộ thử đọc [main 8bcdaf1a67541058823d6d7468bf7ff3122c234d](https://github.com/ngynneyu/team_19_no_3/commit/8bcdaf1a67541058823d6d7468bf7ff3122c234d) từ Git vào thư mục tạm, [CI main 5/5](https://github.com/ngynneyu/team_19_no_3/actions/runs/52674560601). No11 đã có trên main. No14 còn là mục menu tạm.

| Phụ thuộc | Căn cứ kiểm ngày 30/12 | Còn chờ |
|---|---|---|
| [#38](https://github.com/ngynneyu/team_19_no_3/issues/38) đóng | [PR #69](https://github.com/ngynneyu/team_19_no_3/pull/69) đã ghép, Uyên duyệt `cfb482e`. [#71](https://github.com/ngynneyu/team_19_no_3/pull/71) cập nhật hồ sơ. Đã kiểm 10 liên kết top, Back và đổi ID | Lặp lại No9 sau ghép No14 |
| [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) đóng | [PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72) được duyệt tại `444b371` và ghép tại `6475721`. Đã kiểm UI và API No11, danh sách giữ đơn hủy, tổng tiền loại hủy | Lặp lại sau ghép |
| [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) đóng | T4 đã ghép qua PR #73–77, cuối cùng là [#77](https://github.com/ngynneyu/team_19_no_3/pull/77). Đã dùng schema có `users.session_version` và `orders.edit_version` | Đối chiếu sổ nhóm khi cập nhật hồ sơ T4 |
| [#47](https://github.com/ngynneyu/team_19_no_3/issues/47) mở | [PR #78](https://github.com/ngynneyu/team_19_no_3/pull/78) `030955d`, [CI 5/5](https://github.com/ngynneyu/team_19_no_3/actions/runs/52676022318). Đã thử riêng và cùng Home | Chờ review, chốt hợp đồng và ghép |
| [#48](https://github.com/ngynneyu/team_19_no_3/issues/48) mở | [PR #79](https://github.com/ngynneyu/team_19_no_3/pull/79) `b8ed162`, [CI 5/5](https://github.com/ngynneyu/team_19_no_3/actions/runs/52679189479). Đã thử cùng Báo cáo | Chờ review, xử lý xung đột và ghép |
| [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) mở | Chưa có xác nhận của nhóm trên SHA tích hợp | Vinh tổng hợp KT-01–08, cả nhóm xác nhận BB ổn định |
| [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) mở | `05_reconcile.sql` local, kiểm `params`, `months`, `kpi`, `top`, `period_orders` | Uyên chốt SQL, Hưng kiểm lại |

Theo [phân công](../../requirements/assigne_list.md#no3--quản-lý-khách-hàng-crm), [quy trình](../../../CONTRIBUTING.md), [kế hoạch](../../planning/checkpoint-plan.md), mục 7 sổ nhóm và #45, BB cá nhân phải ghép main và #49 phải xác nhận BB chung ổn định. Cả hai điều kiện còn thiếu. Không chờ #44. [#52](https://github.com/ngynneyu/team_19_no_3/issues/52) tiếp tục nộp BB độc lập. Giữ NC tùy chọn 1 điểm, mốc nhóm 10/01/2027, chưa có quyết định bỏ qua.

### Phiên bản thử

Trên máy, `crm47` và `crm48` sạch tại đầu hai PR cùng cha `8bcdaf1`. [Runner](../../../tests/no45/run.cjs) lấy nguồn theo đúng SHA trong Git. Riêng `crm50` vẫn ở `aaa49a0` với thay đổi local. Bản chạy trực tiếp dùng ba tệp nêu dưới đây. Runner băm nối đường dẫn tương đối, byte NUL và nội dung theo thứ tự `sqlFiles`, kiểm bản sao và so lại nguồn sau thử. [Log](checks.txt) có thêm dấu của ba tệp ghép thử.

| Đầu vào | Commit hoặc SHA-256 của dữ liệu local |
|---|---|
| #47 · PR #78 · API, Vue, tests và SQL | `030955de7f634a4561abaac3c097cf9ea85eb0a0` |
| #48 · PR #79 · API, Vue, tests và SQL | `b8ed16285aba4d955a2ed1cbc038cb64b6f491f6` |
| `feature/50-sql-reconciliation` · SQL, `read.cjs`, `fixtures.cjs` | `a1fe7834614bc32f6c74578878f6fe3f083f5ee31d57723eadb3188316273e2f` |
| Riêng `crm50/database/tests/05_reconcile.sql` | `68783fe4280bf6e1e54b6b0dc08c53ac1bc87c9ddbc554e0d7f87a7a59d8f46e` |

<a id="tich-hop"></a>
### Ghép thử và các điểm phải xác nhận

- [Sổ nhóm ở main](https://github.com/ngynneyu/team_19_no_3/blob/8bcdaf1a67541058823d6d7468bf7ff3122c234d/PROGRESS.md) còn để mở #37 và #40 trong khi GitHub đã đóng. [Bình luận kiểm chéo của Uyên](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8208792215) xác nhận phần B ở `f8ea8d9`, còn nhờ nhóm bổ sung A và C. Giữ các dòng lịch sử ngoài #45 nguyên trạng. [Phân tích sơ bộ](../../design/analysis.md) ghi PHP 8.2, máy thử dùng PHP 8.6.0 và [helper đã ghép](https://github.com/ngynneyu/team_19_no_3/blob/8bcdaf1a67541058823d6d7468bf7ff3122c234d/final-api/app/common/session.php).
- Từ hai worktree sạch, lấy từng tệp gốc bằng `git show 8bcdaf1:<đường-dẫn>` vào tệp tạm UTF-8 giữ LF, rồi chạy `git merge-file -p <tệp-crm48> <tệp-gốc> <tệp-crm47>`. Có 4 vùng xung đột trong `App.vue` ở import, đổi route, sai vai trò và focus, 1 ở `session-avatar.test.js` và 1 ở `PROGRESS.md`. `api.js` ghép tự động. Runner chỉ ghép mã và test trong thư mục tạm. Dùng `--union` riêng cho ba tệp chung rồi khép khối test Home bằng `})` trước `const reportSession`, vì Git gộp dấu đóng của hai test làm một, gây `Unexpected end of input`.
- [Test Home dòng 160–165](https://github.com/ngynneyu/team_19_no_3/blob/b8ed16285aba4d955a2ed1cbc038cb64b6f491f6/tests/no48-session.cjs#L160-L165) đợi menu tạm trên `#reports` và loại cả link khách. Trong bản ghép thử, riêng route này phải có bảng tháng, đúng tab, nợ 5.400.000 đ và 5 link No9 của seed, không hiện nhắc việc hoặc link sửa đơn, không gọi API nhắc việc. Xem `combine` trong runner. Uyên và Hưng cần đồng bộ ca này khi ghép hai PR. Không chỉnh nguồn hai PR hay ứng dụng #45.
- [Đề No14](../../requirements/No3_quan_ly_khach_hang_crm.md#no14user-báo-cáo) nêu tiền nguyên đồng. #47 trả chuỗi chữ số nếu vượt `Number.MAX_SAFE_INTEGER`. Nháp dùng `null` và “—” cho mẫu số 0, vẫn hiện số chuyển đổi khách cũ, chấp nhận tỷ lệ trên 100%, trung bình làm tròn đồng, hòa top lấy ID tăng dần. Đơn hợp lệ 0 đồng vẫn tính đơn, tỷ trọng `null` nếu tổng 0. Chờ Uyên và Hưng xác nhận cùng #50. Không tự sửa nghiệp vụ.
- API kiểm `require_user_auth($pdo)` trước khi lọc, đọc trạng thái hoạt động mỗi request. Model dùng PDO tham số hóa, transaction chỉ đọc và JOIN top theo cả chủ lẫn ID. Mỗi chủ có thể trùng mã. No11 giữ dòng hủy trong danh sách, loại nó khỏi tổng tiền. Nợ No14 tính mọi ngày trạng thái 1/2. Dữ liệu nhắc việc chỉ dùng kiểm Home.

## Chạy lại

Tại `D:\xampp\htdocs\crm45` với PowerShell 7. Chỉ lệnh đầu chạy hoàn toàn từ hồ sơ #45, không cần DB, mạng, npm hoặc các nháp anh em.

```powershell
node tests/no45/check-series.cjs
$env:MARIADB_BIN = 'D:/xampp/mysql/bin'
node tests/no45/run.cjs
```

- [Kiểm offline](../../../tests/no45/check-series.cjs) đọc lại ba nguồn, tính lại và so byte của bảng TSV. Có thể truyền đường dẫn JSON khác cùng cấu trúc làm đối số. Lỗi thoát khác 0. Tám phép làm hỏng bản sao trong bộ nhớ chỉ chứng minh công cụ từ chối dữ liệu sai. [Năm lần chạy CLI](checks.txt) trên bản sao sửa sai đều trả mã 1.
- Tùy chọn `node tests/no45/check-series.cjs --samples50` đọc thêm `../crm50/docs/testing/issue-50-sql/samples.jsonl` ngày 27/12. Kiểm mẫu tĩnh 17/17 báo cáo về tháng, độ dài, giá trị, tổng KPI và No11 cùng kỳ. Ba mẫu có cùng chủ và kỳ seed là U1, U2 và 24m khớp toàn bộ `data` của `seed-1`, `seed-2` và `long-1`. Không cộng vào 21 lượt trực tiếp. Cần cùng tháng seed khi so hai bản ghi.
- [Kiểm trực tiếp](../../../tests/no45/run.cjs) cần các object Git của main, #78, #79 và ba tệp ở `../crm50` đúng phiên bản. `--baseline` dừng sau main và #78. `--live` chỉ chạy kiểm PHP, frontend, build và đối soát #45 trên bản ghép thử. Mặc định chạy cả ba nền và các bộ #47, T2, #48, #45, giữ nguyên hồ sơ. Chỉ thêm `--record` khi muốn thay JSON, TSV và năm PNG ở **#45** sau lượt thành công. Cập nhật biên bản theo ngày và phiên bản đã đo. Không dùng `--shots`. Nếu đầu vào #50 thay đổi, runner sẽ dừng. Kiểm diff và cập nhật dấu sau khi xác nhận phiên bản mới.
- Windows · PHP CLI và máy chủ PHP 8.6.0 x64 (`D:\xampp\php\php.exe`, PDO MySQL), MariaDB 10.4.32, Node 26.14.0, npm 11.21.3, Vue 3.5.47, Vite 8.4.1, Playwright 1.66.1. #47 và #48 dùng Chromium 156.0.8078.4 có cửa sổ ở `%LOCALAPPDATA%\ms-playwright\chromium-1248\chrome-win64\chrome.exe` nếu có hoặc `PW_EXECUTABLE_PATH`. T2 và #45 dùng Chromium headless theo lockfile (161.0.8219.4). Máy đã có trình duyệt và cache npm. Cần Git, tar, pwsh và bộ `mysql_install_db.exe`, `mysqld.exe`, `mysql.exe`.
- Chỉ bind `127.0.0.1`. Kiểm cổng trống 5173 (Vue), 8000 (API), 33348 (DB Home), 33447 (DB No14). `VITE_API_BASE_URL=http://127.0.0.1:8000/app/controller/`, CORS cho phép đúng origin Vue. Từ `git archive` chỉ lấy nguồn đã theo dõi, ghi đè danh sách tệp nháp cần thiết vào thư mục ngẫu nhiên, cài riêng theo lockfile. Không sao chép cấu hình máy thật.
- [Kiểm nghiệp vụ](../../../tests/no45/live.cjs) dùng `tests/report-env.cjs` của #47. Trước CREATE kiểm `information_schema`, trước seed kiểm `test47` trống và thử từ chối sai dấu. CLI và PHP phải trùng datadir riêng, DB, FK 1, `+07:00`. Kiểm lại trước các đợt ghi. Thứ tự theo [database](../../../database/README.md) là 01 → 02 → test 02 → 03 → test 03 → test 04. Cùng tháng, xác minh 1 Admin, 4 User, 48 khách, 96 đơn, 48 lịch sử. Không có bảng thật bị tác động. Khối `finally` đóng trình duyệt, dừng các tiến trình con và xóa đúng DB, phiên, bản build và bản sao tạm của lượt chạy. Không cần chạy lệnh dọn DB.
- Mỗi tập dùng một phiên SQL riêng với bốn biến và `SOURCE`. Đọc mục `params` phải có `OK` đúng chủ, ngày, khoảng, N, sau đó kiểm `months` theo `ym`. Lượt #47 gốc dùng riêng `reconcile.sql` của #78, thay tham số trong bộ nhớ. Bảng #45 chỉ dùng #50. Ví dụ cho A trong DB thử khi đã có dữ liệu A/B của lần đo này

```sql
SET @owner=8, @from_ym='2026-11', @to_ym='2026-11', @today_vn='2026-12-30';
SOURCE database/tests/05_reconcile.sql
```

## Cách đọc bằng chứng

[observations.json](observations.json) giữ một lượt mỗi dòng, gồm tham số, số trước kỳ, hàng SQL, KPI, top, JSON từ **chính GET của Vue**, ô văn bản và href lấy từ toàn bộ DOM, kể cả hàng phải cuộn. Trường `id` nối sang cột `case` trong [series.tsv](series.tsv). Mỗi dòng TSV là một trường của một tháng, hai cột sai lệch so với SQL. Cột `expected` là kỳ vọng theo đơn vị ghi bên cạnh. Cột `chart` luôn ghi “Chưa triển khai”. Không có lần vẽ nào trong phép đo.

- Home User → Báo cáo `#reports` → `api.getReport({ from, to, signal })` → bảng. Vue nhận `MM/YYYY`, GET dùng `YYYY-MM`, DOM là `MM-YYYY`. Mỗi lần tìm hợp lệ được đo có đúng 1 GET báo cáo từ Vue. #78 còn kiểm `api.getSession` và dấu phiên trước khi hiển thị kết quả hoặc lỗi. Request thử thêm `user_id` và API No11 được gửi độc lập. Không có ghi xen giữa các lần đọc trong một lượt. Kiểm dấu SHA-256 của dữ liệu khách, đơn và lịch sử trước/sau.
- Kỳ `[S,E)` tính theo `Asia/Ho_Chi_Minh`. Dùng tháng chuẩn liên tục, không sắp lại hoặc điền tháng. So tiền nguyên đồng bằng `BigInt`. Cộng năm chuỗi phát sinh với KPI tương ứng. Chỉ so điểm lũy kế cuối với KPI tổng khách, kiểm từng điểm bằng số trước kỳ cộng dần và COUNT độc lập của SQL.
- Khi toàn kỳ không khách mới, không chuyển đổi, không đơn hợp lệ, Vue hiện đúng một câu trống và vẫn giữ thẻ cùng bảng. Tháng trống xen giữa vẫn có số 0 và lũy kế không đổi. Các quy đổi triệu đồng dưới đây chỉ là phép tính kiểm thử.

| Mục dự kiến | Đối chiếu thực tế | Đơn vị dự kiến |
|---|---|---|
| 1 · Cột nhóm | `new_customers` theo `created`, `converted` theo `converted_at`, độc lập ngày tạo | khách |
| 2 · Đường | `total_customers` gồm Lead và khách trước kỳ | khách |
| 3 · Cột nhóm | `revenue` và `paid` theo `order_date`, loại hủy, chia 1.000.000 đúng một lần khi lập kỳ vọng | triệu đồng |
| 4 · Đường | `orders` theo `order_date`, bỏ trạng thái 4, giữ đơn 0 đồng | đơn |

### Số đo chính

| Ca · chủ | Tháng | Mới | Chuyển | Lũy kế | Doanh thu (đ) | Thu (đ) | Đơn | Kỳ vọng tiền (triệu) |
|---|---|---:|---:|---:|---:|---:|---:|---|
| Seed U1 và U2, mỗi chủ mỗi tháng | 01–12/2026 | 2 | 1 | 2, 4, …, 24 | 780.000 | 330.000 | 3 | 0,78 và 0,33 |
| [three · U5](three.png) | 09/2026 | 1 | 1 | 5 | 200.000 | 50.000 | 1 | 0,2 và 0,05 |
| three · U5 | 10/2026 | 0 | 0 | 5 | 0 | 0 | 0 | 0 và 0 |
| three · U5 | 11/2026 | 1 | 0 | 6 | 300.000 | 300.000 | 1 | 0,3 và 0,3 |
| [pair-a · U8](pair-a.png) | 11/2026 | 0 | 1 | 1 | 2.000.000 | 500.000 | 1 | 2 và 0,5 |
| [pair-b · U9](pair-b.png) | 11/2026 | 1 | 0 | 2 | 1.250.000 | 100.000 | 1 | 1,25 và 0,1 |
| [large · U10](large.png) | 11/2026 | 0 | 1 | 1 | 9.990.998.990.009.001 | 9.990.998.990.009.001 | 10.001 | 9990998990,009001 cho cả hai |

**Giới hạn của bộ đọc #50.** Chạy `node tests/no45/run.cjs --live`, xem dòng `LIMIT` ở [log](checks.txt). U10 có một khách trước kỳ, chuyển ngày 01/11, 10.001 đơn đã thu đủ cùng ngày, mỗi đơn 999 × 999.999.999 đ. `snapshot` trong `tests/no50/read.cjs` dùng `reduce` khởi tạo bằng số 0 rồi cộng chuỗi. Kết quả `09990998990009001` khác `9990998990009001` của SQL. `largeSnapshot` chỉ xử lý đúng lỗi này, đọc lại cùng đầu ra SQL 05, so theo đồng bằng `BigInt` và giữ nguyên chuỗi API. Ép sang `Number` sẽ mất 1 đ. Trên ảnh 1440 px, thẻ doanh thu ngắt giữa nhóm chữ số, bảng tháng vẫn hiện trọn số. Uyên cần kiểm lại phép cộng ở #50 và cách xuống dòng ở #47, Hưng kiểm lại trước khi chốt.

Ngày chạy 30/12/2026. Seed `[01/01/2026,01/01/2027)` mỗi chủ có 24 khách, 12 chuyển, 36 đơn hợp lệ trong 48 dòng, 9.360.000 / 3.960.000 đ. M1–M3 là ba tháng trọn vẹn trước tháng chạy, `[01/09,01/12/2026)`. U5 có 4 khách trước kỳ. Khách 52 có hai lịch sử. Giao dịch 90.000 hủy bị loại. Số liệu 500.000 / 350.000, trung bình 250.000, nợ 150.000. [Chọn riêng M2](empty.png) vẫn còn 5 khách và nợ. No13 thu đủ làm M1 tăng thu 150.000, nợ về 0. U6 riêng thêm 80.000 tại E cho khách cũ, nợ tăng lên 230.000, sáu chuỗi giữ nguyên.

A/B cùng `KH00001`, `DH000001`, kỳ `[01/11,01/12/2026)`. A có khách 64, đơn 115 và 116 (hủy). B có khách 65, đơn 117 và Lead 66. Ngày đặt 01/11, tháng tạo đơn 12/2026. Nợ A/B là 1.500.000 / 1.150.000 đ. Tách được chủ cả khi cùng mã và khi có phiên B độc lập. [Các trường hợp còn lại và cách tái hiện](PHASE-A-PR.md#kt-07).

## Bám 15 ô của #45

Giữ trạng thái mở của issue. V là việc, T là ca kiểm thử, B là yêu cầu bằng chứng và đóng. Dòng ghi đạt BB chỉ nói về đầu vào đã chạy.

| Ô | Nội dung | Bằng chứng hoặc phần còn chờ |
|---|---|---|
| V1 | Cùng GET, hai cột nhóm, hai đường | [GET và bảng](../../../tests/no45/live.cjs) đã kiểm. Chart.js 4 chờ B |
| V2 | Sáu chuỗi, lũy kế, đồng và triệu | [570 điểm](series.tsv) có kỳ vọng, chờ so dataset |
| V3 | Trục, màu, chú giải, tooltip, rỗng | [Tháng trống](three.png), [kỳ rỗng](empty.png) chỉ ở BB. Chờ hình thật |
| V4 | Đổi kỳ, destroy, bảo toàn BB | [Bộ lọc và yêu cầu muộn](PHASE-A-PR.md#loc) đạt BB. Chưa có instance |
| V5 | Quyền, chủ phiên và JOIN | [KT-02](PHASE-A-PR.md#kt-02), [helper](../../../final-api/app/common/session.php). Cần xác nhận trên main đã ghép |
| T1 | 1/12/24, sai kỳ, kết quả cũ | [Vue và PHP](PHASE-A-PR.md#loc) đã kiểm, chờ vòng đời chart |
| T2 | Hai User, tháng rỗng, 2 và 0,5 triệu | [A](pair-a.png), [B](pair-b.png), [số đo](series.tsv). Chờ cột và điểm |
| T3 | Đổi kỳ, đổi User, ảnh và màn hẹp | [Giữ hai GET](../../../tests/no45/live.cjs), [log](checks.txt). Chưa có ảnh biểu đồ |
| T4 | 403, ID ngoài chủ, dữ liệu trước/sau | [Quyền](PHASE-A-PR.md#kt-02) trên bản sao, lặp lại ở B |
| T5 | Vue → PHP → DB, tải, lỗi, thử lại, F5, CSRF | [Ca và kết quả](PHASE-A-PR.md#loc), [log](checks.txt). Chờ ghép |
| B1 | Đường vào, HTTP, JSON | [Mô tả PR local](PHASE-A-PR.md#http) |
| B2 | Hồi quy, bảo vệ DB thử | [Runner](../../../tests/no45/run.cjs), [đối soát](../../../tests/no45/live.cjs), [phát hiện sai](../../../tests/no45/check-series.cjs) |
| B3 | Lint, helper, test, build, CI | [Kết quả](checks.txt). Chưa có SHA và CI cho diff #45 |
| B4 | Môi trường và từng ca trong PR | [PR-DRAFT](PHASE-A-PR.md). Cập nhật sau thay đổi và khi có SHA |
| B5 | Hưng review, sửa góp ý, ghép và đóng | Chưa thực hiện. [PROGRESS](../../../PROGRESS.md) giữ mở |

## Bắt đầu B và bàn giao

1. Đọc lại main, #39, #40, #47, #48, #49 và #50. Chỉ khi BB của Uyên đã ghép và nhóm xác nhận ổn định tại #49 trên SHA tích hợp, bảo toàn diff local và đối chiếu lại nguồn đã ghép. Bỏ cách ghép tạm, chạy trên bản tích hợp thay cho các nháp. Kiểm cả bảy phụ thuộc khi nghiệm thu.
2. Uyên nối bốn biểu đồ vào No14, dùng một kết quả đã xác thực. Chạy lại KT-02/07, mọi ca ở đây, so từng dataset, tooltip và tiền lớn, kể cả 1 đồng. Thử hủy trước tạo, lỗi từng phần, thử lại, tải chậm, rời trang, resize và đổi phiên. Chụp đủ màu, chú giải, điểm tháng, rỗng, sau đổi kỳ, rê/chạm tại 1440/768/390/320 px cho 1/12/24 tháng.
3. Sau ghép, chạy lại phần bị ảnh hưởng ở #49 gồm KT-01/02 (Home, quyền, phiên, No9), KT-04/05 (đơn và chuyển đổi), KT-06/07/08 (lịch sử, nợ, báo cáo, nhắc việc). Hưng review, xử lý góp ý, ghi PR thật, SHA ghép, CI và bằng chứng vào sổ trước khi đóng. Hưng nhận trạng thái NC cùng phần hồi quy cho #52. Bản nháp chưa gửi ra ngoài.
