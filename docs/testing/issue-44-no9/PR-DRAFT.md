# PR · No9 · Popup thêm chăm sóc tại chỗ (C-NC-01)

Refs #44

**Issue** [#44](https://github.com/ngynneyu/team_19_no_3/issues/44) · C-NC-01 · Uyên (C) phụ trách · Hưng (A) review · Vinh (B) giữ No9. Cập nhật ngày 03/01/2027 trên nền `origin/main` `c02cd29`, nhánh `feature/44-activity-popup`.

### Tóm tắt thay đổi
- `final-frontend/src/components/CustomerActivities.vue`: chuyển nút “Thêm chăm sóc” ở chế độ `embedded` (No9) sang mở popup modal (`role="dialog"`, `aria-modal="true"`), giữ nguyên URL `#customer?id=...`, vị trí cuộn, bảng hiện có và route BB `#activity-new?customer_id=...`.
  - Mở popup gọi `GET customer_activity.php?clock_only=1` kèm `X-CSRF-Token` để lấy giờ server mới nhất và kiểm tra phiên/CSRF.
  - Hỗ trợ 3 cách đóng (Hủy, `×`, bấm nền) + phím `Escape`; kéo chuột từ bên trong ra nền không đóng; khóa mọi thao tác đóng khi đang lưu (`busy`); focus ban đầu vào `#activity-type`, focus trap `Tab`/`Shift+Tab`, trả focus về nút mở khi đóng/lưu xong.
  - Sau `POST 200`, đóng popup, phát `invalidated`, gọi 1 `GET` cập nhật bảng và thẻ No9 tại chỗ (`synced`). Nếu `GET` lỗi (ca M3), báo rõ đã lưu và chỉ retry `GET`. Nếu `POST` mất/hỏng phản hồi, giữ nháp, cảnh báo chưa xác nhận và cung cấp nút “Kiểm tra lịch sử” chỉ chạy `GET`.
- `final-frontend/src/components/ActivityForm.vue`: tinh chỉnh `input[type="datetime-local"]` trên màn hẹp (`<= 420px`) để không bị biểu tượng lịch che chữ `AM`/`PM`.
- Kiểm thử & hồ sơ: bổ sung 3 bộ unit test popup trong `final-frontend/tests/session-avatar.test.js` (415/415 PASS), cập nhật `tests/no44*.cjs`, `tests/no48-flows.cjs`, `tests/no40/journey.cjs` và minh chứng trong `docs/testing/issue-44-no9/`.

**Kết quả kiểm thử trên nền `c02cd29`**:
- PHP lint 15/15, `helpers.php` PASS, `customer_activity.php` 29/29, `customer_activity_model.php` 3/3 rollback.
- Frontend unit tests **415/415 PASS**, `npm run build` PASS.
- E2E Playwright (`node tests/no44.cjs --shots`): **60/60 nhóm PASS** (popup + route BB trực tiếp + 320/390px + M1–M3 + S1–S5 + P1–P13 + T1–T3 + K0–K11).
- Tích hợp Home (#48) **11/11 PASS**, Báo cáo (#47) **12/12 PASS**.
- Ảnh minh chứng: [popup trống](popup-empty.png), [lỗi từng trường](popup-validation.png), [320 px](popup-320.png), [K3](popup-step-3.png), [K5](popup-step-5.png), [K6](popup-step-6.png), [K10](popup-step-10.png), [Home #48](48-home.png), [Top 5 #47](47-top.png).

**Môi trường** Windows, PHP CLI và server 8.6.0, Node 26.14.0, npm 11.21.3, Vue 3.5.47, Chromium 161.0.8219.4. MariaDB 10.4.32 thử riêng `127.0.0.1:33344`, `test44` utf8mb4, FK=1, +07:00, PHP Asia/Ho_Chi_Minh. Xem [biên bản](README.md) và [kết quả đã lược](results.txt).

**Đường vào** Vue `http://127.0.0.1:5173/` → No6 hoặc No11 → tên khách → `/#customer?id=49` → “Thêm chăm sóc” → `/#activity-new?customer_id=49` → Hủy/Lưu → No9. API `http://127.0.0.1:8000/app/controller/` đặt bằng `VITE_API_BASE_URL` lúc build thử. PHP cổng 8044 cho phiên ghi độc lập. Đây là các URL tạm khi runner đang chạy. [api.js](../../../final-frontend/src/services/api.js) của Vinh gửi cookie phiên, JSON và `X-CSRF-Token` của GET lịch sử. PHP dùng helper chung `api_init`, `db`, `require_user_auth` và `json_response`. Không gửi chủ trong luồng UI.

### Hợp đồng HTTP

- GET `customer-detail.php?id=49` lấy khách, tổng, đơn và ngày. GET `customer_activity.php?customer_id=49` đọc đủ lịch sử, không phân trang. GET `customer_activity.php?clock_only=1` yêu cầu phiên và CSRF chăm sóc, chỉ trả giờ trong `data`.
- POST `customer_activity.php` với JSON của K5 dưới đây, thay dấu nội dung theo lượt. Hẹn trống gửi `null`. DELETE cùng endpoint với `{"customer_id":49,"id":52}` tại K8. ID 52 lấy từ GET sau K5. Sau cả hai thao tác phải GET lại.
- Ví dụ dùng dữ liệu thử với token đã che, dấu nội dung rút gọn và giờ GET thay bằng ký hiệu. Lần lượt là GET lúc rỗng, thân POST, phản hồi thành công chung khi ghi, lỗi kiểm tra, lỗi quyền, lỗi CSRF, sai chủ và sai ID lịch sử.

```json
{"success":true,"code":200,"message":"OK","data":{"customer_id":49,"code":"KH00001","name":"Khách X","last_activity_at":null,"next_contact_at":null,"items":[],"csrf_token":"[đã che]","server_time":"[giờ server Y-m-d H:i:s]"},"errors":{}}
```

```json
{"customer_id":49,"activity_type":4,"activity_at":"2026-12-24 10:30:17","content":"no44-…-D","next_contact_at":"2026-12-26 14:45:23"}
```

```json
{"success":true,"code":200,"message":"OK","data":null,"errors":{}}
```

```jsonl
{"success":false,"code":422,"message":"Vui lòng kiểm tra dữ liệu.","data":null,"errors":{"activity_type":"Hãy chọn hình thức.","content":"Hãy nhập nội dung."}}
{"success":false,"code":403,"message":"Vui lòng đăng nhập lại.","data":null,"errors":{"reason":"session_required"}}
{"success":false,"code":403,"message":"Vui lòng đăng nhập bằng tài khoản User.","data":null,"errors":{"reason":"wrong_role"}}
{"success":false,"code":403,"message":"Vui lòng tải lại trang.","data":null,"errors":{"reason":"invalid_csrf"}}
{"success":false,"code":404,"message":"Không tìm thấy khách hàng.","data":null,"errors":{}}
{"success":false,"code":404,"message":"Không tìm thấy lịch sử chăm sóc.","data":null,"errors":{"reason":"activity_missing"}}
```

### Chuẩn bị và kiểm thử

Lưu ý khi review [ảnh trang riêng ở 320 px](bb-320.png). Hai nút vẫn thao tác được, biểu tượng lịch che một phần ký hiệu AM trong ô ngày giờ. Uyên cần kiểm lại độ rộng khi được triển khai popup.

Chạy từ gốc #44. Từng lệnh dưới đây exit 0. CLI tự kiểm cổng, tạo datadir ngoài webroot, từ chối PDO sai dấu trước seed, so CLI và hai PDO, import 01 → 02 → test 02 → 03 → test 03 → test 04. Mốc 1/4/48/96/48. Thêm U=5 sở hữu X=49 và Y=50, V=6 sở hữu Z=51. Dọn theo ID và dấu riêng, khôi phục đăng nhập seed, so 5 bảng, dừng tiến trình và xóa bản sao trong `finally`. Không chạy T2 độc lập trên DB cá nhân. [Cách chạy chi tiết](README.md#cách-chạy-và-dọn).

```powershell
php -l final-api/app/controller/customer_activity.php
php -l final-api/app/model/customer_activity.php
php -l final-api/app/controller/customer-detail.php
php tests/php/helpers.php
php tests/php/customer_activity.php
php tests/php/customer_activity_model.php
Push-Location final-frontend
try {
    npm ci
    node --test --test-forbid-only "tests/**/*.test.js"
    npm run build
} finally { Pop-Location }
npm ci --prefix tests
Get-ChildItem tests/no44*.cjs | ForEach-Object { node --check $_.FullName }
node tests/no44.cjs --t2 --shots
node tests/no44.cjs --draft=48 --shots
node tests/no44.cjs --draft=47 --shots
```

Lint PHP 15/15 (danh sách đầy đủ trong biên bản), helpers 69/69, validation PHP 29/29, rollback PDO giả 3/3, Vue 248/248, build đạt, kiểm cú pháp runner 5/5. `npm --prefix tests run test:t2` chạy qua `--t2` đạt 5/5. [SQL độc lập](reconcile.sql) và [log](results.txt) kèm kết quả sau dọn.

| Ca | Dữ liệu và bước thực hiện | Mong đợi | Thực tế trên Vue, HTTP và DB | Kết quả và minh chứng |
|---|---|---|---|---|
| L1–2 BB | No6/11 → X, sửa khách, tạo đơn, Back, Hủy, URL riêng | Đúng X, không lưu | No8 đúng tên, No12 đúng ID, 0 ghi chăm sóc | [2/2](results.txt) |
| K0–11 BB | T=27/12, X rỗng → A, B, C nhập lùi → hủy xóa rồi xóa C → D trùng B → N trống → xóa lần lượt N, D, B, A. Thử mai 00:00 | Hẹn theo thời gian rồi ID, kể cả NULL, khớp No6 | Mỗi lần ghi 1 POST hoặc DELETE 200, GET 200. SQL và UI lần lượt ∅/A/BA/BAC/BA/DBA/NDBA/DBA/BA/A/∅ cả sau F5. 2 đơn có 1 hủy, thẻ 1/200.000/50.000/150.000. Hẹn mai chỉ đỏ khi giả lập sang ngày | [12/12](README.md#kt-06) · [D](bb-step-5.png) · [N](bb-step-6.png) |
| P và S BB | KH00001 1/25, X/Y/Z, Guest, logout, khóa, Admin, token thiếu/sai/hết hiệu lực, đổi tab và giữ phản hồi | Chặn trước nghiệp vụ, không lộ chủ, bỏ phản hồi cũ | 401 phiên, 403 đúng lý do, 404 chéo, 422 ID sai. SQL giữ nguyên khi từ chối. POST X đến muộn chỉ ghi X, Y/phiên mới sạch | [20/20](README.md#kt-02) |
| V BB | Trống, sai loại/ngày, tương lai, hẹn trước/bằng/+1 giây, Unicode 1.000/1.001, HTML, GET chậm | Lỗi đúng ô, nội dung an toàn, không lặp | 22 POST kiểm tra sai trả 422, SQL giữ nguyên. Form 422 giữ nháp. Bấm kép hợp lệ 1 POST 200, 1 dòng. Thử 390/320 | [16/16](bb-validation.png) · [320](bb-320.png) |
| T BB | Hai phiên ghi cùng giây, ép lỗi cập nhật hẹn từ DB thử | Ghi đủ 2 dòng, lỗi rollback | 2 kết nối, ID 58 trước 57. POST và DELETE lỗi 500, SQL bằng trước, thẻ giữ hẹn | [3/3](results.txt) |
| M BB | Cắt phản hồi sau khi ghi, GET 503, mạng, JSON hỏng | Đối soát, không tự ghi lại | 1 giao dịch mỗi thao tác, đọc lại khớp SQL. Với POST chưa xác nhận người thử vào lịch sử thủ công | [7/7](README.md#đầu-vào-điều-hướng-và-lỗi) |
| Nháp #48 | K0–10 qua Home | Đồng bộ hẹn và hình thức | D thắng B, N ẩn X, xóa N khôi phục D, nợ 150.000 | [11/11](48-home.png) |
| Nháp #47 | K0–10 qua top 5 và R1 đổi phiên | Không đổi KPI khách và đơn | GET và 7 thẻ bằng K0, mở đúng X, đổi sang V không còn X | [12/12](47-top.png) |

**Tổng BB trang riêng 60/60 nhóm**. Hai lượt nháp độc lập cùng SHA nền, không cộng vào BB hay popup. [Danh sách tệp đã phủ và 14 ô](README.md#thử-tách-biệt-với-nháp). Chưa có bản tích hợp #40, #47, #48, #49 để nghiệm thu. #34/#38 đã ghép. Chờ BB của Uyên được ghép và nhóm xác nhận tại #49. Vinh cần xác nhận header lịch sử ở chế độ nhúng. Chưa chạy bất cứ ca popup nào, gồm ba cách đóng, focus, xử lý giao dịch khi đóng, giữ URL và cập nhật tại chỗ. M3 cần phân biệt đã lưu nhưng lỗi tải với chưa xác nhận, không tự ghi lại. Hưng chưa review. Sau duyệt local cần đi theo [checklist](README.md#checklist-sau-khi-đủ-điều-kiện) và cập nhật bằng chứng trên SHA thật trước khi đóng.
