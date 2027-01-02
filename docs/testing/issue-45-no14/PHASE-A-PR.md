# Refs #45 · No14 · Chuẩn bị đối soát trước khi làm bốn biểu đồ

> Hồ sơ lịch sử ngày 30/12/2026. Xem [bản tích hợp hiện tại](README.md) để chạy lại. Các lệnh runner trong hồ sơ này áp dụng cho phiên bản giai đoạn A.

**Bản nháp local ngày 30/12/2026, chưa xin review.** Uyên (C) phụ trách, Codex thực hiện kiểm tra, Hưng (A) sẽ review. Theo [mẫu #40](https://github.com/ngynneyu/team_19_no_3/issues/40). [Biên bản, các SHA-256 và 15 ô](PHASE-A.md) · [PROGRESS](../../../PROGRESS.md).

**Nền đã kiểm** [main 8bcdaf1a67541058823d6d7468bf7ff3122c234d](https://github.com/ngynneyu/team_19_no_3/commit/8bcdaf1a67541058823d6d7468bf7ff3122c234d) gồm No11 qua [#72](https://github.com/ngynneyu/team_19_no_3/pull/72). Thử thêm [#78](https://github.com/ngynneyu/team_19_no_3/pull/78) `030955d`, [#79](https://github.com/ngynneyu/team_19_no_3/pull/79) `b8ed162` và SQL #50 local. [CI main](https://github.com/ngynneyu/team_19_no_3/actions/runs/52674560601), [CI #78](https://github.com/ngynneyu/team_19_no_3/actions/runs/52676022318) và [CI #79](https://github.com/ngynneyu/team_19_no_3/actions/runs/52679189479) mỗi bản 5/5. Không có CI cho bản ghép thử hay diff #45. Nhánh `feature/45-report-charts` giữ HEAD `aaa49a0`. Ba đường dẫn chưa commit gồm `tests/no45/`, `docs/testing/issue-45-no14/` và `PROGRESS.md`. Chưa triển khai biểu đồ hoặc sửa ứng dụng.

<a id="http"></a>
## Môi trường và HTTP

Windows · PowerShell 7 · PHP 8.6.0 x64 PDO MySQL · MariaDB 10.4.32 riêng `test47` và `test48`, FK 1, +07:00 · Node 26.14.0 · npm 11.21.3 · Vue 3.5.47 · Vite 8.4.1 · Playwright 1.66.1 · Chromium. Tài khoản và dữ liệu giả. Phiên, bí mật và đường dẫn tạm đã lược khỏi bằng chứng.

1. Trong lúc bộ thử đang chạy, đăng nhập User hoạt động tại [Home](http://127.0.0.1:5173/) → **Báo cáo** hoặc mở [/#reports](http://127.0.0.1:5173/#reports). Nhập `MM/YYYY`, bấm **Xem báo cáo**. Đọc bảy thẻ, bảng `MM-YYYY` và bấm tên top để mở No9. Muốn xem thủ công riêng #47, dùng `node tests/no47.cjs --demo` ở bản sao đã cài như bên dưới rồi Enter để dọn.
2. `VITE_API_BASE_URL=http://127.0.0.1:8000/app/controller/`. Vue và PHP chung hostname. `api.getReport({from, to, signal})` qua lớp của Vinh với credentials, chỉ gửi hai tháng. `GET report.php?from=2026-11&to=2026-11`. PHP dùng `api_init`, `require_method`, `db`, `require_user_auth` và `json_response`. GET chỉ đọc. Khi thử No11, `GET http://127.0.0.1:8000/app/controller/orders.php?order_date_from=2026-11-01&order_date_to=2026-11-30&page=1&per_page=10` trên cùng máy chủ PHP, phiên và DB.
3. HTTP 200 của A, 422 khi User bỏ cả hai tham số, 403 khi thiếu phiên và khi dùng Admin. Đối chiếu [phản hồi theo lượt](observations.json) và [kết quả HTTP đã lọc](checks.txt).

```json
{"success":true,"code":200,"message":"OK","data":{"months":["2026-11"],"new_customers":[0],"converted":[1],"orders":[1],"revenue":[2000000],"paid":[500000],"total_customers":[1],"kpi":{"total_customers":1,"new_customers":0,"converted":1,"orders":1,"revenue":2000000,"paid":500000,"debt":1500000,"debt_count":1,"conversion":null,"average":2000000,"change":{"total_customers":0,"new_customers":null,"revenue":null,"orders":null}},"top_customers":[{"id":64,"code":"KH00001","name":"Mẫu A 1","orders":1,"revenue":2000000,"share":100}]},"errors":{}}
```
```json
{"success":false,"code":422,"message":"Vui lòng kiểm tra kỳ báo cáo.","data":null,"errors":{"from":"Hãy chọn từ tháng.","to":"Hãy chọn đến tháng."}}
```
```json
{"success":false,"code":403,"message":"Vui lòng đăng nhập lại.","data":null,"errors":{"reason":"session_required"}}
```
```json
{"success":false,"code":403,"message":"Vui lòng đăng nhập bằng tài khoản User.","data":null,"errors":{"reason":"wrong_role"}}
```

## Chuẩn bị, chạy và dọn

```powershell
Set-Location D:\xampp\htdocs\crm45
$env:MARIADB_BIN = 'D:/xampp/mysql/bin'
node tests/no45/run.cjs
node tests/no45/check-series.cjs
```

Lượt tạo bộ bằng chứng dùng `node tests/no45/run.cjs --record` với cache npm có sẵn. [Điều kiện máy và bản nháp cần có](PHASE-A.md#chạy-lại). Runner kiểm nguồn trước/sau và cổng trống. Chỉ chạy từ CLI, trên thư mục tạm và instance mới. Cố ý đặt sai dấu PHP phải dừng được trước seed, sau đó khôi phục và kiểm đủ CLI/PHP. Nạp cùng tháng 01 → 02 → test 02 → 03 → test 03 → test 04, kiểm 1/4/48/96/48 rồi mới thêm dữ liệu. `finally` dừng đúng tiến trình con, xóa thư mục tạm có kiểm đường dẫn, gồm DB, phiên và bản build. Không tắt FK, không xóa bảng, không dùng cấu hình thật.

Các lệnh tương ứng ở gốc **bản sao #78 và bản ghép thử**. Runner lint mọi PHP dưới `final-api/app` và `tests/php`, dùng `git archive` theo SHA và cài theo lockfile trong thư mục tạm.

```powershell
php -l final-api/app/controller/report.php
php -l final-api/app/model/report.php
php tests/php/helpers.php
php tests/php/report.php
Push-Location final-frontend
try {
    npm ci
    node --test --test-forbid-only "tests/**/*.test.js"
    npm run build
} finally {
    Pop-Location
}
npm ci --prefix tests
node tests/no47.cjs
# Sau khi runner thêm Home và SQL #50 trong thư mục tạm, lặp lại lint, test và build
php tests/php/reminders.php
node tests/no47.cjs --t2
node tests/no48.cjs
# Runner đưa bộ đối chiếu #45 vào tests trong thư mục tạm
node tests/live.cjs
```

| Lượt | Số đạt/tổng và phạm vi |
|---|---|
| Main `8bcdaf1` từ Git | Lint 39/39, helpers 116/116, npm ci, 322/322 test frontend, build đạt. Chưa có report.php |
| PR #78 riêng | Lint 43/43, helpers 116/116, PHP báo cáo 56/56, cả hai npm ci đạt, frontend 351/351, build đạt, 45/45 nhóm `no47.cjs` |
| #78 + #79 ghép thử | Lint 46/46, helpers 116/116, PHP báo cáo 56/56, nhắc việc 4/4 khoảng và 5/5 chênh ngày. Frontend 366/366, build đạt, Playwright T2 5/5, #47 đạt 45/45 và #48 đạt 51/51 sau khi cập nhật riêng ca `#reports` trong bản sao |
| Bản ghép thử với SQL #50 | 21/21 lượt, 95 dòng tháng, 570/570 điểm và 21/21 đối chiếu No11. KT-02 đạt 8/8 nhóm. Bộ đọc JS của #50 đạt 20/21, xem ca `large` dưới đây |
| Đọc bản ghi, không chạy HTTP mới | 8/8 biến thể lỗi bị phát hiện. Kiểm sai thứ tự, thiếu phần tử, lệch đồng, sai ô, null thay 0, sai dư đầu, thiếu Vue và ép chuỗi tiền lớn thành số không an toàn |
| Chỉ kiểm mẫu SQL lưu ngày 27/12 | `node tests/no45/check-series.cjs --samples50` kiểm hợp đồng 17/17 mẫu tĩnh. Ba báo cáo seed U1, U2 và 24m trùng toàn bộ JSON `data` của lượt mới |


[Log theo từng lượt](checks.txt). Số PASS trong các bảng dưới tham chiếu 45 nhóm của #78 khi ghép thử. Các nhóm KT có thể cùng dùng một ca, không cộng thành tổng nghiệm thu.

<a id="kt-02"></a>
## KT-02 · Quyền và phiên

| Ca | Dữ liệu và bước thực hiện | Mong đợi | Thực tế trên Vue, HTTP và DB | Kết quả và minh chứng |
|---|---|---|---|---|
| Q1 | Guest gọi report trước khi chọn kỳ, OPTIONS rồi POST/PUT/DELETE | Chặn trước lọc, chỉ đọc | GET 403 `session_required`, session.php 401, OPTIONS 204 đúng origin, ba lệnh ghi 405 | Đạt [PASS 1](checks.txt) |
| Q2 | Login Admin, xem Home và mở #reports | Không có CRM, không mất phiên Admin | Menu ẩn, URL về đăng nhập tại tab đó, report 403 `wrong_role`, session vẫn Admin | Đạt [PASS 2](checks.txt) |
| Q3 | Logout User, gọi lại report và phiên | Không còn quyền | Vue về login, 403 `session_required` và 401. Ba lượt A/B/A giữ nguyên DB nghiệp vụ | Đạt [A-B-A](checks.txt) |
| Q4 | Khóa User đang xem, bấm Xem, sau đó mở khóa | Kiểm lại trạng thái | Vue về login, 403 `session_required`, mở khóa vẫn phải đăng nhập lại | Đạt [PASS 37–38](checks.txt) |
| Q5 | Hai phiên độc lập, cùng mã, gắn `user_id` của bên kia vào GET đối chứng | Lấy chủ phiên | Cả 21 phản hồi đối chứng có `data` trùng GET gốc. A/B lần lượt 2.000.000 và 1.250.000 đ. Phiên B độc lập không đổi | Đạt [A](pair-a.png) · [B](pair-b.png) |
| Q6 | Top → No9 → Back. Tráo ID 64/65 trên URL, GET và DELETE có CSRF, so ID không tồn tại | Không đọc hay ghi chéo | Đúng tên khi cùng chủ. Vue báo không tìm thấy, GET 404 giống ID 2147483647, DELETE 404. Hai dấu DB trùng nhau | Đạt [PASS 6–7, 11–12 và A-B-A](checks.txt) |
| Q7 | Thiếu CSRF khi tạo No12 và xóa No11, thử sai chủ rồi đúng chủ | Từ chối ghi sai | 403 thiếu CSRF, xóa chéo 404, xóa đúng chủ 200. Kiểm No9 và DB còn mốc chuyển | Đạt [PASS 39–43](checks.txt) |
| Q8 | Giữ GET A, tab Home logout/login B, thả GET. Thử đổi phiên không có sự kiện focus hoặc storage và tên có thẻ HTML | Không hiện lại A, tên hiển thị an toàn | Home và báo cáo chỉ còn B, doanh thu 1.250.000 đ, DB không đổi. Tên U2 hiện như văn bản, không tạo ảnh | Đạt [PASS 23–25 và Delayed A](checks.txt) |

<a id="kt-07"></a>
## KT-07 · Sáu chuỗi và số tiền

[Tạo dữ liệu và đo](../../../tests/no45/live.cjs) · [SQL → JSON → Vue theo từng điểm](series.tsv) · [KPI, thứ tự và liên kết top, bảng đầy đủ](observations.json). Trong từng dòng bên dưới, tên ca là khóa `id`. SQL #50 chạy trước GET, dùng 4 biến trong cùng phiên. Mỗi lượt kiểm `params.status=OK`, tháng liên tục, năm tổng phát sinh, số trước kỳ, số cuối kỳ, thẻ, top, trạng thái trống, số dòng và tổng API No11 đã ghép. GET 200 trên tất cả 21 lượt, 0 điểm lệch. Tiền tính bằng đồng.

| Ca | Dữ liệu và bước thực hiện | Mong đợi | Thực tế trên Vue, HTTP và DB | Kết quả và minh chứng |
|---|---|---|---|---|
| seed-1, seed-2 | U1/U2, Home → Báo cáo, 01–12/2026, F5, mở từng khách | Mỗi tháng 2 mới, 1 chuyển, 3 đơn, 780.000 / 330.000 | Lũy kế 2 đến 24. Mỗi chủ 36/48 đơn, 9.360.000 / 3.960.000, nợ 5.400.000. 10 link đúng chủ. No11 trang 10/20 không đổi tổng | Đạt 2/2 [144 điểm](series.tsv) |
| long-1, long-2 | Cả hai chủ chọn 01/2025–12/2026 | Đủ 24 tháng mỗi chủ | 12 dòng đầu đều 0, 12 dòng cuối như seed. Đọc cả dòng ngoài vùng nhìn | Đạt 2/2 [288 điểm](series.tsv) |
| three | U5, 4 khách trước kỳ. Chọn 09–11/2026. Khách 52 chuyển ngày 01/09, 2 lịch sử, 2 × 100.000 thu 50.000, đơn 300.000 đủ, hủy 90.000. Thêm Lead 30/11 lúc 23:59:59 | M1–M3 lũy kế 5/5/6. Loại khách tại 01/12 và đơn hủy | No11 có 3 dòng. Báo cáo 2 đơn, 500.000 / 350.000, trung bình 250.000, nợ 150.000. Chuyển 1/0/0, tháng giữa 0 phát sinh | Đạt [18 điểm](three.png) |
| debt-only | U5 chỉ 10/2026 | Giữ lũy kế và nợ cũ | Một câu trống, 5 khách, nợ 150.000. Top rỗng, No11 trong kỳ nợ 0 | Đạt [6 điểm](empty.png) |
| paid | U5 sửa đơn đầu ở No13 thành đã thanh toán rồi xem lại | Thu đổi trong tháng đặt | M1/M2/M3 thu 200.000/0/300.000, tổng 500.000, nợ 0 | Đạt [18 điểm](series.tsv) |
| outside | U6 dựng lại mẫu, thêm 80.000 chưa thu cho khách cũ đúng 01/12 | Chỉ nợ hiện tại thay đổi | Mọi tháng trùng U5 trước sửa. No14 nợ 230.000 trên 2 đơn. No11 trong kỳ vẫn nợ 150.000 | Đạt [18 điểm](series.tsv) |
| empty | U7, 11/2023 trước mọi dữ liệu | Trống hoàn toàn | Sáu giá trị 0, nợ 0, hiện câu trống một lần | Đạt [6 điểm](observations.json) |
| new | U7, 12/2023 chỉ tạo một Lead | Có phát sinh dù không đơn | 1 mới, 0 chuyển, lũy kế 1, không báo trống | Đạt [6 điểm](observations.json) |
| cancelled | U7, 01/2024 chỉ có đơn hủy 90.000 | Không tính tiền hoặc đơn | No11 1 dòng. No14 0 đơn, lũy kế 1, top rỗng | Đạt [6 điểm](series.tsv) |
| converted | U7, chuyển khách cũ 29/02/2024 lúc 23:59:59 | Không chia 0 | 0 mới, 1 chuyển, tỷ lệ null, Vue “—”, không báo trống | Đạt [6 điểm](observations.json) |
| zero | U7, đơn hợp lệ 0 đ ngày 01/03/2024 | Có 1 đơn, tiền 0 | Đơn 1, trung bình 0, top có khách, tỷ trọng null, không báo trống | Đạt [6 điểm](observations.json) |
| one-dong | U7, thu đủ 1 đ ngày 30/04/2024 | Chính xác 1 đ | SQL/JSON/Vue cùng 1 đ, kỳ vọng 0,000001 triệu | Đạt [6 điểm](series.tsv) |
| balance | U7, 05/2024 không phát sinh | Chỉ lũy kế | Còn 1 khách, nợ 0, hiện đúng câu trống | Đạt [6 điểm](series.tsv) |
| pair-a, return-a | U8, 11/2026, KH00001, DH000001 đặt 01/11 tạo tháng 12, 2.000.000 thu 500.000, thêm hủy 90.000. Kiểm trước và sau B | 1 đơn, 2 và 0,5 triệu | No11 2 dòng. No14 mới/chuyển/tổng 0/1/1, tiền nguyên đồng, nợ 1.500.000, khách 64 | Đạt 2/2 [12 điểm](pair-a.png) |
| pair-b, parallel-b, parallel-b-end | U9 trùng mã, đơn tháng 11 tạo tháng 12, 1.250.000 thu 100.000. Đo trong chuỗi A/B/A và ở phiên riêng trước/sau | 1 đơn, 1,25 và 0,1 triệu | Mới/chuyển/tổng 1/0/2, nợ 1.150.000, khách 65, không có tiền của A | Đạt 3/3 [18 điểm](pair-b.png) |
| large | U10, 11/2026, khách cũ chuyển ngày 01/11, 10.001 đơn đủ tiền × 998.999.999.001 đ | Giữ đúng từng đồng cho cả thu và doanh thu | SQL, GET 200, Vue và No11 đều 9.990.998.990.009.001 đ, nợ 0. Chuỗi trong JSON, thẻ xuống dòng | Đạt [6 điểm](large.png) bằng BigInt. Bộ đọc JS #50 lỗi [LIMIT](checks.txt) |

<a id="loc"></a>
## Bộ lọc, phản hồi muộn và lỗi

| Ca | Dữ liệu và bước thực hiện | Mong đợi | Thực tế trên Vue, HTTP và DB | Kết quả và minh chứng |
|---|---|---|---|---|
| F1 | Mở lịch trên Chromium tiếng Anh, đổi năm, tìm 1/12/24 tháng và qua năm nhuận | Nhãn Việt, không mất biên | Mặc định 01–12/2026, 1 và 24 tháng đúng SQL, 12/2023–02/2024 đúng tháng | Đạt [PASS 13, 16](checks.txt) |
| F2 | Thiếu từng ô hoặc cả hai, 00/13, sai dạng, đảo, tương lai, 25 tháng | Lỗi đúng trường, ẩn dữ liệu cũ | Bản ghép thử 9/9 chặn trước GET. #47 trả 14/14 HTTP 422 đúng trường, data null. Ép 422 thật về Vue hiện lỗi từ tháng | Đạt [PASS 14–15, 21](checks.txt) |
| F3 | Giữ hai GET thật cho 12 rồi 4 tháng, gửi kỳ một tháng hoặc thiếu from, thả ngược. Thêm phản hồi 403 muộn | Chỉ kỳ cuối có hiệu lực | 2/2 lần giữ A và B, C đúng còn 1 dòng, C sai ẩn bảng. Không kẹt tải. 200/403 cũ không ghi đè. Unit test riêng ép finally cũ | Đạt [PASS 17–19 và Held A,B](checks.txt) |
| F4 | Mô phỏng mất mạng, 503, HTML 403, JSON hỏng, dữ liệu hỏng. Sửa phản hồi thật thành lệch tháng hoặc thiếu paid | Ẩn dữ liệu, không lộ lỗi, thử lại được | 5/5 ở #47 và 2/2 trên bản ghép thử ẩn thẻ, thử lại GET thật thành công | Đạt [PASS 20 và Wrong month](checks.txt) |
| F5 | Lỗi kiểm phiên khi focus, thử lại. Trỏ bản sao PHP vào DB thử không tồn tại rồi khôi phục | Ẩn workspace hoặc số cũ | Giữ kỳ sau xác minh. 500 thật không lộ chi tiết, phục hồi đúng số | Đạt [PASS 22 và 45](checks.txt) |
| F6 | 320/375/390/430/768/1024/1440 px, kiểm lại bảng và thẻ | Không tràn trang | 7/7 độ rộng đúng dữ liệu BB | Đạt [PASS 27](checks.txt) |
| F7 | Khách cũ, chuyển đổi 200%, hòa top 5/6, 10.001 đơn lớn | Không cắt tỷ lệ, không mất đồng | Hòa theo ID, KH00008 hạng 5. Tổng `"9990998990009001"` trong JSON, Vue giữ đủ số nguyên | Đạt [PASS 31–35](checks.txt) |
| F8 | No12 tạo, No13 đổi số lượng thu đủ rồi hủy. Xóa qua No11. Kiểm ghi xen ở test snapshot riêng | Không đảo chuyển đổi, mỗi lần đọc nhất quán | 200.000 → 300.000 → 0. Xóa đơn đủ 300.000 ở bộ riêng còn 200.000 / 50.000. Chèn 12.345 giữa hai SELECT chỉ xuất hiện ở GET sau | Đạt [PASS 39–44](checks.txt) |

## Chưa kiểm và người xử lý

- Uyên và Hưng cần ghép lại `App.vue`, hai khối test phiên và hồ sơ, cập nhật ca `#reports` trong test Home. [Cách tái hiện và phạm vi điều chỉnh tạm](PHASE-A.md#tich-hop). Giữ kiểm tra không gọi GET nhắc việc ngoài Home.
- Uyên cần kiểm bộ đọc SQL của #50. Chạy `node tests/no45/run.cjs --live` rồi tìm `LIMIT`. Phép cộng `0 + "9990998990009001"` cho ra `"09990998990009001"`. Bản thử #45 kiểm lại cùng kết quả SQL bằng `BigInt`, không sửa #50. Kiểm lại [chỗ ngắt dòng giữa nhóm chữ số trên thẻ doanh thu](large.png) của #47 ở 1440 px.
- Uyên chờ ghép BB và xác nhận #49 do Vinh tổng hợp. Cần kiểm trên cùng SHA với No11 T4, Home, No14 và SQL cuối. Máy thử dùng MariaDB, chưa chạy bản ghép thử trên MySQL 8.4 hoặc điện thoại vật lý.
- **Chưa triển khai hoặc kiểm biểu đồ thật.** Chờ B cho cả bốn biểu đồ, màu, trục, tooltip, hủy và tạo lại, lỗi tải thư viện, resize, chạm và ảnh. [Danh sách chạy lại và bàn giao #49/#52](PHASE-A.md#bắt-đầu-b-và-bàn-giao). Chưa có PR #45, review của Hưng, SHA ghép hay CI tương ứng.
