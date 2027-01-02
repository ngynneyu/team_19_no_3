# No9 · Bằng chứng triển khai và kiểm thử cho [#44](https://github.com/ngynneyu/team_19_no_3/issues/44)

**Giai đoạn B · 02–03/01/2027, giờ Việt Nam.** Đã đồng bộ nhánh `feature/44-activity-popup` lên `origin/main` ([c02cd29](https://github.com/ngynneyu/team_19_no_3/commit/c02cd29)) sau khi các phụ thuộc `#34`, `#38`, `#40`, `#46`, `#47`, `#48`, `#49`, `#50` đã ghép vào `main`. Đã triển khai popup thêm chăm sóc trên No9 (`CustomerActivities.vue`, `ActivityForm.vue`), giữ nguyên route BB `#activity-new?customer_id=...`, cập nhật bộ kiểm thử frontend và E2E. [Bản nháp PR](PR-DRAFT.md) · [SQL](reconcile.sql) · [Nhật ký](results.txt) · [Sổ nhóm](../../../PROGRESS.md#7-phần-nâng-cao).

| Nguồn chạy độc lập | Đạt | Phạm vi |
|---|---|---|
| Frontend unit test (`node --test`) | **415/415** | Toàn bộ frontend + 3 bộ ca riêng cho popup No9 (đóng 3 cách/Escape/kéo trong/khóa khi bận, M3, 422/CSRF/403) |
| PHP lint + unit test | **15/15 lint · 29/29 · 3/3** | Lint PHP, `helpers.php`, `customer_activity.php`, rollback `customer_activity_model.php` |
| E2E Popup No9 + Route BB (`tests/no44.cjs --shots`) | **60/60** | 2 điều hướng & popup UX, 12 trình tự và ngày, 15 quyền, 16 đầu vào, 3 giao dịch, 7 mạng (M1–M3), 5 đổi phiên/khách |
| Tích hợp Home (#48) + Popup No9 (`--draft=48 --shots`) | **11/11** | Home ↔ No9 popup và dữ liệu hẹn |
| Tích hợp Báo cáo (#47) + Popup No9 (`--draft=47 --shots`) | **12/12** | No14 ↔ No9 popup và đổi tài khoản |

Mỗi dòng PASS trong [nhật ký](results.txt) là một nhóm kiểm tra có thể gồm nhiều request. Không cộng các lần thử nháp vào kết quả BB. [KT-02](#kt-02) · [KT-06](#kt-06) · [Đối chiếu 14 ô](#đối-chiếu-14-ô-của-44) · [Chạy lại](#cách-chạy-và-dọn).

## Điều kiện của nhóm

Đã đọc toàn văn #44, quan hệ Blocked by, phản hồi và các PR liên quan. #44 mở, 0 bình luận, 14 ô chưa đánh dấu. Khi bắt đầu và lúc kiểm lại 00:52 ngày 27/12, GitHub và `origin/main` cho cùng nền và cùng sáu phụ thuộc.

| Phụ thuộc | Tình trạng và căn cứ | Việc còn lại |
|---|---|---|
| [#34](https://github.com/ngynneyu/team_19_no_3/issues/34) | Đóng, [#56](https://github.com/ngynneyu/team_19_no_3/pull/56) `14da964`. Dùng bản đã ghép dù mục 6 trong sổ còn ô trống. | Giữ API, form, route, quy tắc khóa và thứ tự. |
| [#38](https://github.com/ngynneyu/team_19_no_3/issues/38) | Đóng, [#69](https://github.com/ngynneyu/team_19_no_3/pull/69) `146e436` và [#71](https://github.com/ngynneyu/team_19_no_3/pull/71). | Vinh xác nhận vị trí popup. |
| [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) | Mở. T4 chưa chốt, No11 trên nền là bản T2. | Hưng tổng hợp bản tích hợp, kiểm lại KT-02/06. |
| [#47](https://github.com/ngynneyu/team_19_no_3/issues/47) | Mở. Nền chưa có API báo cáo. | Chờ ghép, kiểm lại top 5, phiên, KPI. |
| [#48](https://github.com/ngynneyu/team_19_no_3/issues/48) | Mở. Home trên nền chưa có nhắc việc. | Chờ ghép, kiểm lại Home và đổi ca mở form đúng thời điểm. |
| [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) | Mở, 0 bình luận, chưa có ba người xác nhận BB chung trên cùng SHA. | Vinh tổng hợp sau #40, #46–48, nhóm xác nhận ổn định. |

Theo [phân công](../../requirements/assigne_list.md#no3--quản-lý-khách-hàng-crm), [quy trình](../../../CONTRIBUTING.md), [kế hoạch](../../planning/checkpoint-plan.md) và mục 7 sổ nhóm, chỉ bắt đầu B sau khi **BB của Uyên đã ghép và nhóm xác nhận BB ổn định ở #49**. Kiểm thêm tình trạng [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) ([PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72) đang mở) và [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) (mở) khi rà BB của Uyên. Hai việc này nằm ngoài sáu phụ thuộc trực tiếp. Không chờ #45. [CRM CI](https://github.com/ngynneyu/team_19_no_3/actions/runs/51970100964) 5/5 chỉ áp dụng cho nền. Kết quả local và CI không thay xác nhận nhóm. NC tùy chọn 1 điểm, chốt nhóm 10/01/2027, không chặn [#52](https://github.com/ngynneyu/team_19_no_3/issues/52).

## Nguồn và điểm ghép cho Vinh

- [Đặc tả No9](../../requirements/No3_quan_ly_khach_hang_crm.md#no9user-khách-hàng--chi-tiết) mục 1.4, 2.3–2.4, [lưu ý giảng viên](../../requirements/lecturer-note.md), [No6](../issue-36-no6.md), [No9](../issue-38-no9.md) và [biên bản #34](../no9-ui-regression-20261223.md). `34.spec.js` và `extra.spec.js` không có trên nền. Kết quả 116/116 là lịch sử. Các ca Node trong `session-avatar.test.js` có dùng stub cho form, bộ này chạy SFC thật.
- [App.vue](../../../final-frontend/src/App.vue) và [routes.js](../../../final-frontend/src/services/routes.js) kiểm phiên và ID, khóa component theo `sessionVersion` và ID. [CustomerDetail.vue](../../../final-frontend/src/components/CustomerDetail.vue) của Vinh lấy `customer-detail.php?id=…`, giữ thông tin khách, 6 thẻ và đơn. `CustomerActivities` nhận `:customer_id="customerId" embedded :show-cards="false"`. Thẻ hẹn dùng ngày server, kể cả thay đổi ngày trên trang đang mở.
- **Chờ Vinh xác nhận** dùng ngay header “Lịch sử chăm sóc” của [CustomerActivities.vue](../../../final-frontend/src/components/CustomerActivities.vue) do Uyên quản lý. #56/#69 xác nhận hợp đồng BB, chưa thấy duyệt vị trí NC. Chỉ đổi thao tác mở ở `embedded` sau khi đủ điều kiện. Giữ URL `#customer?id=…`, vị trí cuộn, bảng hiện có và route BB `#activity-new?customer_id=…`. Không dùng `creating` của cả trang làm cờ popup. Dùng [ActivityForm.vue](../../../final-frontend/src/components/ActivityForm.vue) mới mỗi lần mở, `serverTime/defaultTime/requestedAt` cùng lượt, `saving/canSave/errors`, `save/cancel`, [activity.js](../../../final-frontend/src/services/activity.js) và [API của Vinh](../../../final-frontend/src/services/api.js) với `json/query/csrfToken/signal` và cookie phiên.
- BB POST gọi `back()` để remount. Ở No9 gán lại cùng hash không bảo đảm GET. Nhánh NC sau POST xác nhận cần bỏ snapshot bằng `invalidated({customer_id})`, đọc lại đúng khách, dùng một GET cho bảng và `synced({customer_id,last_activity_at,next_contact_at,today})`. Giữ `ready/not-found/access-denied`, kiểm ID, phiên và lượt request cả khi lỗi, hủy đồng hồ và request cũ. Không tự suy ID hay hẹn từ POST.
- [Controller](../../../final-api/app/controller/customer_activity.php) gọi `require_user_auth(db())`, [session.php](../../../final-api/app/common/session.php) đọc lại `users.status=1`. [Model](../../../final-api/app/model/customer_activity.php) dùng PDO tham số hóa. JOIN, khóa khách `FOR UPDATE`, ghi và tính hẹn đều theo chủ trong phiên. `change()` tính lại từ `activity_at DESC, id DESC` trong cùng transaction. Lấy đúng NULL ở dòng mới nhất. [Chi tiết](../../../final-api/app/model/customer.php) lọc chủ và cộng đơn độc lập. Mã đã ghép giải quyết trường hợp trùng giây dù phân tích ban đầu còn để mở. Không sửa helper, schema hay seed.

## Cách chạy và dọn

Windows, PowerShell 7, PHP CLI và hai `cli-server` 8.6.0, MariaDB 10.4.32, Node 26.14.0, npm 11.21.3, Vue 3.5.47, Vite 8.4.1, Playwright 1.66.1, Chromium headless 161.0.8219.4. Chạy từ `D:\xampp\htdocs\crm44`. Mỗi lệnh dưới đây trả 0. Cần PHP có `pdo_mysql` và `mbstring`, `pwsh`, bộ MariaDB Windows trong `D:\xampp\mysql\bin` hoặc biến `MARIADB_BIN`. Máy này có sẵn Chromium headless của Playwright. Nếu thiếu, chạy `npm --prefix tests exec -- playwright install --only-shell chromium` trước khi thử. Chạy lần lượt, không dùng chung cổng.

```powershell
foreach ($p in @(
  'final-api/app/controller/customer_activity.php','final-api/app/model/customer_activity.php',
  'final-api/app/controller/customer-detail.php','final-api/app/model/customer.php',
  'final-api/app/common/api.php','final-api/app/common/db.php','final-api/app/common/session.php',
  'final-api/app/controller/session.php','final-api/app/controller/login.php','final-api/app/controller/logout.php',
  'final-api/app/controller/customers.php','final-api/app/controller/orders.php',
  'tests/php/helpers.php','tests/php/customer_activity.php','tests/php/customer_activity_model.php'
)) { php -l $p }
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

- Lint PHP 15/15, helpers 69/69, validation PHP 29/29, PDO giả 3/3. Vue 248/248, build đạt. Cả hai `npm ci` thành công. `node --check` 5/5. `--t2` gọi `npm --prefix tests run test:t2` (thêm `--output` trong vùng tạm), 5/5, exit 0. Không chạy trực tiếp T2 trên DB ngoài. `tests/ci/run.sh` vẫn chỉ dành cho dịch vụ CI. Lược `--shots` để không thay ảnh hồ sơ. [Kết quả chọn lọc](results.txt) lưu kết quả lần chốt, cần cập nhật khi đổi bản thử.
- [CLI](../../../tests/no44.cjs) → [môi trường](../../../tests/no44-env.cjs) → [hành trình](../../../tests/no44-journey.cjs) → [HTTP và giao dịch](../../../tests/no44-http.cjs) → [lỗi và phiên](../../../tests/no44-errors.cjs). Chỉ CLI dựng DB, không nhận URL/DSN từ ngoài. Kiểm cổng trống trước, không dừng dịch vụ sẵn có. Dùng `127.0.0.1` cho Vue `5173`, PHP `8000` và `8044`, MariaDB `33344`. Truyền `VITE_API_BASE_URL=http://127.0.0.1:8000/app/controller/` vào môi trường build thử và T2. Không ghi `.env`.
- Tạo datadir mới trong `%TEMP%\no44-*` ngoài webroot, giới hạn loopback. Trước CREATE, CLI và PDO 2 server phải khớp đường dẫn chuẩn, `information_schema`, cổng, FK=1 và +07:00. Kiểm PHP dùng Asia/Ho_Chi_Minh. Sau CREATE `test44`, cố ý để PDO trỏ sai, xác nhận bị chặn trước seed. Chỉ khi cả ba trùng `test44` trống utf8mb4 mới nạp. Probe chỉ đọc do CLI sinh trong bản sao tạm. Kiểm lại dấu trước đăng nhập, thử ghi và dọn.
- Theo [quy trình DB](../../../database/README.md) nạp 01 → 02 → test 02 (`3 2 1 3 0`) → 03 → test 03 (`PASS 6 1 5 1 15`) → test 04 (`PASS 12 5 14 8`) cùng ngày. Mốc gốc 1 Admin, 4 User, 48 khách, 96 đơn, 48 lịch sử. Mỗi lần chạy dùng instance mới. FK luôn bật, không xóa bảng.
- `finally` đóng context, xóa dữ liệu thử theo ID chủ, ID khách và dấu riêng, khôi phục `last_login` và `updated` của seed. Trigger thử được gỡ trong `finally` riêng. So toàn bộ 5 bảng với trước T2, rồi dừng đúng tiến trình con, kiểm thư mục và dấu chủ trước khi xóa bản tạm gồm DB, phiên, API và build. Kể cả khi assertion lỗi, khối dọn ngoài vẫn chạy. Lượt phát triển đã bắt lỗi khác collation khi đếm tiền tố và dọn sạch. Đã sửa riêng SQL thử bằng so khớp nhị phân và chạy lại.

## KT-06

T = 27/12/2026 theo PHP và DB Việt Nam. Dùng User thử U=5 có X=49, Y=50, V=6 có Z=51. X/Z cùng mã KH00001. X là khách loại 2, tạo ngày 20/12, chuyển đổi 21/12. Y, Z bắt đầu rỗng. Dấu `no44-…` khác nhau theo lượt. Lịch sử thử chứa dấu và hậu tố riêng. Thời gian trong bảng là tháng 12/2026. Cột lịch sử ghi thứ tự **mới → cũ** xác nhận bằng SQL, GET, DOM, sau F5 và sau quay lại từ No6 hoặc nháp. Dòng đầu kỳ kiểm 0 ghi. Mỗi dấu + là đúng 1 POST 200, dấu − đúng 1 DELETE 200. Cả hai trả `data=null` và theo sau bằng GET 200. ID đọc lại từ lịch sử.

| Ca | Bước và ID lịch sử | Số dòng trước → sau, thứ tự | Lần gần nhất / hẹn lưu và hiển thị | No6 cần chăm sóc · Home nháp | Kết quả |
|---|---|---|---|---|---|
| K0 | GET X | 0 → 0, rỗng | Chưa chăm sóc / — | Không | Đạt |
| K1 | +A #49 Gọi điện | 0 → 1, A | 23 08:15:11 / 25 09:10:21 | Có · quá hạn 2 ngày | Đạt |
| K2 | +B #50 Gặp mặt | 1 → 2, BA | 24 10:30:17 / 27 18:30:22 | Có · hôm nay | Đạt |
| K3 | +C #51 Nhắn tin, 22 07:20:13 hẹn 27 23:59:59 | 2 → 3, BAC | 24 10:30:17 / 27 18:30:22 | Có · vẫn B | [Đạt](bb-step-3.png) |
| K4 | Hủy xác nhận xóa C, 0 ghi, rồi −C | 3 → 2, BA | 24 10:30:17 / 27 18:30:22 | Có · vẫn B | Đạt |
| K5 | +D #52 Email trùng giây B | 2 → 3, DBA | 24 10:30:17 / 26 14:45:23 | Có · quá hạn 1 ngày | [Đạt](bb-step-5.png) |
| K6 | +N #53 Khác, không hẹn | 3 → 4, NDBA | 26 16:12:15 / NULL → — | Không | [Đạt](bb-step-6.png) |
| K7 | −N | 4 → 3, DBA | 24 10:30:17 / 26 14:45:23 | Có · D | Đạt |
| K8 | −D | 3 → 2, BA | 24 10:30:17 / 27 18:30:22 | Có · B | Đạt |
| K9 | −B | 2 → 1, A | 23 08:15:11 / 25 09:10:21 | Có · A | Đạt |
| K10 | −A | 1 → 0, rỗng | Chưa chăm sóc / NULL → — | Không | [Đạt](bb-step-10.png) |

- X có DH000001, 2 × 100.000 thu 50.000 và DH000002 hủy 90.000. Cả hai dòng hiện đúng, thẻ luôn là **1 đơn, 200.000 đ, 50.000 đ, 150.000 đ**. Đối chiếu No6 bằng tìm KH00001, chọn “Cần chăm sóc”, so ID và ngày với `needs_care=1`, bỏ lọc khi X vắng. Không đổi phân loại, ngày chuyển, liên hệ, ghi chú hoặc ngày tạo. `updated` là mốc kỹ thuật tự động của DB.
- [reconcile.sql](reconcile.sql) chỉ SELECT. Cùng phiên đặt `SET @owner=5, @customer_id=49, @tag='no44-…'` bằng dấu của lượt đang chạy, rồi đọc file khi các ghi đã commit. Lặp với 5/50, 6/51 và chéo 5/51, 6/49. Khách trong quyền chưa chăm sóc có 1 dòng khách, hai mốc NULL và `appointment_matches=1`. Ngoài quyền không có dòng khách hoặc lịch sử, hai kết quả COUNT vẫn bằng 0. Không đưa biến SQL vào form. Bảng đơn được tổng hợp riêng như cách tách tập ở nháp #50. Mọi lượt K so số dòng mang dấu với toàn bộ lịch sử X và kiểm `<=>` kể cả khi NULL.
- K11 chỉ trên nền BB. Ghi hẹn 28/12 00:00, No6 không chọn X, No9 chưa đỏ. Chỉ thay `server_time` GET thành 27/12 23:59:57 qua Playwright, chờ đồng hồ Vue qua nửa đêm thấy đỏ. Không đổi giờ hệ thống hay ngày DB. Hẹn cuối hôm nay 23:59:59 đỏ ngay trong M3.
- T1 dùng hai phiên U, 2 PHP server, cùng X và cùng giây. Trigger tạm làm chậm UPDATE, thấy 2 kết nối MariaDB hoạt động đồng thời, 2 POST 200, hai dòng #58 và #57, hẹn đúng dòng #58. Thứ tự hai người ghi có thể đảo. T2 ép lỗi UPDATE bằng trigger trên instance tạm, POST và DELETE đều 500, dữ liệu sau bằng trước. T3 kiểm thêm DELETE rollback từ Vue, thẻ giữ hẹn đúng và chỉ GET khi thử lại. Mã ca T2 ở đây thuộc bộ #44, tách khỏi 5 ca E2E checkpoint T2.

## KT-02

Các nhóm P và S dưới đây thuộc BB, xem [nhật ký HTTP và SQL](results.txt). Dấu “=” trong log nghĩa là đối chiếu dữ liệu trước và sau khớp nhau. Các ca bị từ chối trả `data=null`, không đưa nội dung, thông tin phiên hay token vào nhật ký. P1–P9 so dữ liệu khách, đơn và lịch sử của cả hai phía.

| Ca | Cách thử | Mong đợi và kết quả quan sát |
|---|---|---|
| P1 | Hai context seed U1/U2 độc lập, KH00001 ID 1/25 | GET 200 khớp tên SQL từng chủ, chéo 404, 0 ghi. |
| P2–5 | Guest, Admin, logout, khóa. Khi khóa dùng 3 phiên độc lập, mỗi verb là request đầu sau khóa. | GET, POST, DELETE đều 403. `session_required` và `session.php` 401 nếu mất phiên. Admin `wrong_role`. Không thay đổi CRM. |
| P6 × 3, P7 | Thiếu, sai, dùng lại CSRF sau logout/login, rồi thử hợp lệ | POST/DELETE và GET clock_only đều 403 `invalid_csrf` với token không hợp lệ. GET giờ hợp lệ 200 chỉ có `server_time`. |
| P8 | U thêm Y, V thêm Z, kèm chủ giả. Đổi chủ và khách hai chiều trên request. Xóa trên X bằng ID của Y hoặc Z. | Y +1, Z +1 đúng chủ, X 0. GET chi tiết/lịch sử, POST và DELETE chéo 404 như khách vắng. Xóa nhầm dòng 404 `activity_missing`, cả hai phía giữ nguyên. |
| P9–10 | ID 0, 2.5, 3x, 2147483648 tại API. URL sai, không có hoặc ngoài chủ trên UI | 12 phản hồi 422 đúng `customer_id` hoặc `id`. UI về No6 “Không tìm thấy khách hàng.”, 0 ghi. |
| P11–13 | Playwright thay header gửi đến PHP, lần cuối chặn GET cấp lại bằng 503 | 1 POST/DELETE bị từ chối mỗi ca, GET lại, không phát lại ghi. POST giữ form, khóa Lưu nếu chưa có token, thử GET mở lại. DELETE báo chưa xóa. |
| S1–2 | Trì hoãn trả kết quả PHP của X sau GET hoặc POST. Sang Y và mở form Y. | GET 200 đến muộn, 0 ghi, Y rỗng. Enter lặp khi POST, chỉ 1 POST 200, X +1, Y +0, nội dung Y giữ nguyên. |
| S3–4 | Tab 2 logout rồi login User 2 lúc chờ GET, sau đó đổi sang Admin khi đang chờ POST | GET cũ không hiện X, xem ID 25 đúng tên. 1 POST đã ghi cho X, Admin không thấy No9 hay nội dung cũ. |
| S5 | Khóa U ngay trước Lưu | 1 POST 403 `session_required`, hiện Login, số dòng X vẫn là 1. |

## Đầu vào, điều hướng và lỗi

| Ca BB | Bước và dữ liệu | Mong đợi và kết quả |
|---|---|---|
| L1–2 | Từ No6, No11 vào X, Sửa khách, Tạo đơn, Back. Hủy khi có dữ liệu, route trực tiếp, Back | No8 đúng tên X, No12 chọn sẵn X, về đúng khách. Form mới trống, 0 ghi. |
| V, 10 nhóm HTTP | 7 loại sai kể cả `"1"`, mảng, boolean, số lẻ. Thiếu giờ, ngày không thật, sai định dạng, tương lai. Rỗng, khoảng trắng Unicode, mảng, 1.001 ký tự. Hẹn sai ngày/định dạng, trước hoặc bằng. Thiếu nhiều ô. | 21 POST sai một trường + 1 POST sai 4 trường trả 422 đúng khóa và thông báo, SQL =. POST giờ PHP với hẹn chuỗi rỗng lưu NULL, DELETE 200 về rỗng. Đủ 5 loại hợp lệ qua K1–6. |
| V-clock, V-ui, V-date, V-mobile | 2 GET lịch sử trễ 1,1 giây/lần, giờ máy khách Los Angeles. Nhập trống, Unicode trắng, 1.001 chữ, tương lai, hẹn trước/bằng, ngày 29/02/2025 | Form lấy giờ từ GET clock_only có CSRF. Lỗi đúng ô, 0 POST. Chromium xóa ngày sai ở cả hai ô, PHP kiểm trực tiếp chuỗi sai. [Máy tính](bb-validation.png), [320 px](bb-320.png), thử cuộn và khả năng bấm Lưu/Hủy ở 390 và 320 px. |
| V-422, V-1000 | Đổi JSON trên đường gửi để PHP trả 422 thật. Giữ nguyên dữ liệu, sau lần P11 bấm kép Lưu | 2 lỗi dưới ô, DB =. Bấm kép chỉ 1 POST 200, X 0 → 1, 1.000 ký tự có tiếng Việt, xuống dòng, ngoài BMP và HTML nguyên văn. Chuẩn hóa giây :00, hẹn +1 giây hợp lệ dù đã qua. |
| M1 | DELETE đã commit, mất phản hồi, GET 503 | 1 DELETE, X 1 → 0, cả hai thẻ bỏ giá trị cũ, thử lại GET 200 khớp DB. |
| M2 × 3 | GET mất mạng, 503, JSON hỏng | Hiện lỗi, thử lại GET 200, 0 ghi, thẻ rỗng. |
| M3 × 3 | POST 200 rồi GET 503, hoặc làm mất/hỏng phản hồi POST sau khi PHP xử lý | Mỗi ca X 0 → 1, GET lại đúng một dòng và hẹn đỏ, 1 DELETE dọn về 0. Xem giới hạn dưới đây. |

**Giới hạn BB đã tái hiện**. Khi POST 200 rồi GET 503, trang riêng quay về No9, báo “Chưa thể cập nhật lịch sử chăm sóc.”, thẻ “Chưa cập nhật”, thử lại chỉ GET. Chưa nói rõ đã lưu. Khi mất hoặc hỏng phản hồi POST, form giữ nội dung và cảnh báo kết quả chưa xác nhận. Người thử chủ động vào “Lịch sử chăm sóc” trước khi quyết định. Không có POST tự động thứ hai. B cần thông báo riêng cho ghi đã xác nhận và chủ động GET đối soát khi kết quả chưa rõ để tránh lưu trùng. Các lỗi mạng, 503, JSON hỏng, trễ và thời điểm sát nửa đêm được tạo ở lớp Playwright. Các POST/DELETE đã commit, từ chối, rollback và các truy vấn xác minh dùng PHP/MariaDB thật.

**Quan sát trên màn hẹp**. Trên [ảnh BB 320 px](bb-320.png), biểu tượng lịch che một phần ký hiệu AM của ô ngày giờ khi Chromium dùng định dạng 12 giờ. Lưu và Hủy vẫn cuộn tới và bấm được. V-mobile kiểm khả năng thao tác với hai nút. Cần rà thêm độ rộng ô ngày giờ khi thiết kế popup. Giai đoạn A giữ nguyên CSS.

## Thử tách biệt với nháp

Cả hai worktree cùng nền `aaa49a0a8320159b056f132227e910e7e95323c2`. Mỗi lượt dựng riêng từ #44 và chỉ phủ các tệp ứng dụng sau trong vùng tạm. Danh sách dưới đây ghi tương đối từ `final-frontend/src/` và `final-api/app/` theo đúng thứ tự băm. [Log](results.txt) có SHA-256 của chuỗi đường dẫn tính từ gốc repo, byte NUL và nội dung từng tệp nối tiếp. Không lấy test, tài liệu, PROGRESS, cấu hình DB hay ảnh nháp làm kết quả của #44.

- **#48 · 11/11 nhóm K0–10**. `crm48`, `App.vue`, `services/api.js`, `components/CustomerList.vue`, `components/OrderList.vue`, `services/routes.js`, `components/Reminders.vue`, `services/reminders.js`, `controller/reminders.php` và `model/reminder.php`. Sau mỗi bước, Home hiển thị đúng số đến hạn/quá hạn, đúng hẹn và hình thức mới nhất, nợ 1 đơn 150.000 đ. Từ bảng đến hạn hoặc đơn nợ mở lại đúng X. [Home khi D cùng giây B](48-home.png). Đã đọc các runner `no48-env.cjs`, `no48.cjs`, `no48-session.cjs` và `no48-flows.cjs`. Sau B sửa riêng `fillVisit` của bản đã tích hợp, hiện tìm link “Thêm chăm sóc” rồi chờ hash trang riêng. Giữ đối chiếu No9, Home, SQL và thêm ca mở trực tiếp route BB.
- **#47 · 12/12 nhóm K0–10 và R1**. `crm47`, `App.vue`, `services/api.js`, `components/Report.vue`, `services/report.js`, `controller/report.php` và `model/report.php`. Tập riêng chỉ có X có doanh thu trong kỳ. [Top 5 → No9](47-top.png) đúng X. So toàn bộ `data` báo cáo, 7 thẻ và bảng qua các lần thêm/xóa với K0. Đăng xuất U rồi đăng nhập V bằng request cùng context, quay về No14 không còn X. Không suy rộng thành nghiệm thu #47, #48 hoặc bản ghép chung.

## Đối chiếu 14 ô của #44

Trạng thái chuẩn bị của từng ô trong [issue gốc](https://github.com/ngynneyu/team_19_no_3/issues/44). Các ca B ở cột cuối đều chờ đủ điều kiện. Không đánh dấu hoàn thành NC.

| Ô | Nội dung | Đã kiểm hoặc chuẩn bị ở A | Để nghiệm thu |
|---|---|---|---|
| Việc 1 | Nút mở form trống đúng khách, quy tắc nhập | L2, V, [điểm ghép](#nguồn-và-điểm-ghép-cho-vinh) | Vinh xác nhận, mở dialog thật với giờ mới, hẹn trống |
| Việc 2 | POST, lỗi từng ô, chặn lặp, ba cách đóng | V-422, V-1000, S2, P11–13 | B thử từng cách đóng, khóa khi bận, không mất nháp 422 |
| Việc 3 | Đóng và cập nhật tại chỗ, giao dịch, xóa | [K0–11, T1–3](#kt-06), M1–3 | GET tại No9, URL và tài liệu giữ nguyên, khớp trước F5 |
| Việc 4 | Phiên và lọc chủ | [P1–13](#kt-02), model và controller | Rà lại đường ghi, JOIN và thẻ sau ghép |
| Ca 1 | Ba cách đóng, đổi khách, lỗi nhập và mạng | L2, V, M | Hủy, ×, nền mỗi cách 0 POST, mở lại X/Y sạch, focus và bàn phím |
| Ca 2 | Lưu nhanh, nhập lùi, NULL, xóa, F5 | K0–10, V-1000, S2 | Bấm kép và Enter trong dialog, đúng 1 POST và 1 dòng |
| Ca 3 | Phản hồi muộn khi đổi phiên và khách | S1–5, KT-06 | Lặp khi popup mở/đóng và đổi phiên, không áp lỗi nhầm |
| Ca 4 | Guest, logout, khóa, Admin, cùng mã và chủ giả | P1–10, S5 | Kiểm lại API trên SHA ghép |
| Ca 5 | Vue → PHP → DB, tải, rỗng, retry, CSRF, văn bản | K0, M1–3, P11–13, S1, V-1000 | Kiểm B với GET lỗi và POST chưa rõ kết quả |
| Hồ sơ 1 | Đường vào, URL, helper, JSON và lỗi | [PR nháp local](PR-DRAFT.md) | Cập nhật theo bản NC thật |
| Hồ sơ 2 | Hồi quy CLI, dấu DB, dọn | [Môi trường](#cách-chạy-và-dọn), [SQL](reconcile.sql) | Chạy cùng điều kiện ở B |
| Hồ sơ 3 | Lint, helpers, Node, build, CI | [Lệnh và kết quả](#cách-chạy-và-dọn), [CI nền](https://github.com/ngynneyu/team_19_no_3/actions/runs/51970100964) | Kiểm CI SHA mới và hồi quy riêng |
| Hồ sơ 4 | SHA, số ca, ảnh, HTTP, SQL và giới hạn | [PR nháp](PR-DRAFT.md), [log](results.txt) | Cập nhật sau sửa, ảnh dialog trống, lỗi, lưu, nhập lùi, xóa và màn hẹp |
| Hồ sơ 5 | Hưng review, xử lý góp ý, ghép, cập nhật sổ, đóng | [PROGRESS](../../../PROGRESS.md#7-phần-nâng-cao) chỉ ghi giai đoạn A | Chờ duyệt local, PR thật, review, SHA ghép và kiểm lại trước khi đóng |

## Checklist sau khi đủ điều kiện

- [x] Đọc lại sáu phụ thuộc trên main (`c02cd29`), xác minh `#34`, `#38`, `#40`, `#46`, `#47`, `#48`, `#49`, `#50` đã ghép vào `main`. Đã chuyển nền nhánh `feature/44-activity-popup` lên `origin/main`.
- [x] Triển khai B: giữ route BB `#activity-new?customer_id=...`, thêm popup tại header "Lịch sử chăm sóc" (`embedded`), kiểm focus ban đầu (`#activity-type`), Tab/Shift+Tab focus trap, Escape, trả focus về nút mở, kéo từ trong ra nền không đóng, ba cách đóng (Hủy, `×`, nền), khóa đóng khi bận, màn 390/320 px (đã sửa hiển thị `AM`/`PM` trên [popup-320.png](popup-320.png)) và desktop ([popup-empty.png](popup-empty.png), [popup-validation.png](popup-validation.png)). Lấy giờ mới qua `clock_only=1`, phân biệt rõ M3 (POST 200 nhưng GET 503 báo đã lưu + chỉ retry GET; POST chưa rõ kết quả giữ nháp + nút "Kiểm tra lịch sử" chỉ GET).
- [x] Chạy lại toàn bộ kiểm thử: PHP lint 15/15, helpers, validation 29/29, rollback 3/3, Frontend unit 415/415, Vite build, E2E Popup + BB 60/60, Home (#48) 11/11, Báo cáo (#47) 12/12. Đã cập nhật `tests/no48-flows.cjs` và `tests/no40/journey.cjs` cho nút popup.
- [ ] Sau khi người dùng duyệt mới commit, push nhánh `feature/44-activity-popup`, mở PR và chờ Hưng review phân quyền, giao dịch, chống lặp, phản hồi chậm, kiểm CI đúng SHA và ghép PR.
- [ ] Ghi PR thật, SHA ghép, review và kết quả vào `PROGRESS.md` trước khi đóng `#44`.
