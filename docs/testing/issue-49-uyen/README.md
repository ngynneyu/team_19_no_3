# CV-T5-04 · #49 · Hồi quy Uyên và kiểm chéo Vinh

Ngày chạy **02/01/2027**, hạn nội bộ **08/01/2027**. SHA mã ứng dụng **`bd5b78ae7b7787cb6b8057ff044834c1e3639c70`**, đầu `origin/main` sau fetch, worktree `D:/xampp/htdocs/crm49-uyen`, nhánh `test/49-uyen`. SHA chứa hồ sơ là commit cục bộ gần nhất sửa thư mục này, xem `git log -1 --format=%H -- docs/testing/issue-49-uyen`. Vinh ghi cùng SHA làm mốc nghiệm thu trong [PR #83](https://github.com/ngynneyu/team_19_no_3/pull/83). Xem [lượt chạy lại và đối chiếu phần Hưng](pr83-review.md). Phạm vi là BB T2–T5 của #49. Các kịch bản #50 được chạy lại làm đối soát độc lập ở #49. [Issue #49](https://github.com/ngynneyu/team_19_no_3/issues/49)

## Trạng thái nguồn

| Issue | Trạng thái và bản ghép |
|---|---|
| #40 | Đóng, bản T4 và biên bản trên #75–77; lịch sử 7 bình luận và các review trong [nhật ký GitHub](github.txt). |
| #46 | Đóng; #81 ghép tại `bd5b78a`, hồ sơ No5 và mật khẩu. |
| #47 | Đóng; #78 ghép tại `fb79289`, xử lý thêm góp ý No14 ở #80, `4554989`. |
| #48 | Đóng; #79 ghép tại `7d6117f`. |
| #49 | Mở, 0 bình luận thời điểm kiểm lại. Vinh đã mở PR #83, SHA nền bd5b78a. Còn chờ xác nhận tại #49. |
| #50 | #80 đã ghép bộ đối soát; #82 tại `2bd0727` cập nhật hồ sơ và checklist. |

Đọc kết quả theo [đặc tả](../../requirements/No3_quan_ly_khach_hang_crm.md), [phân công](../../requirements/assigne_list.md), [yêu cầu giảng viên](../../requirements/lecturer-note.md), [checkpoint](../../planning/checkpoint-plan.md), [kế hoạch kiểm](../testing.md), [hợp đồng API](../../design/api-t2.md), [SQL](../../../database/README.md) và [quy trình review](../../../CONTRIBUTING.md). No5 cũ trong kịch bản #48 chờ menu placeholder. Sau #81, trang có heading Hồ sơ cá nhân và không gọi nhắc việc. Đã cập nhật điểm kiểm trong [bản sửa test riêng](defects.md). No8 L814 còn ghép ghi chú tự sinh mã của No7 vào mô tả cột; áp dụng quy tắc bắt buộc mã khi sửa ngay tại cùng dòng. Home No1 và No6 dùng cách tô nhãn riêng, Home tính “Hôm nay” theo ngày VN, No6 tô đỏ hẹn ≤ hôm nay. No14 24 tháng gồm cả hai đầu, xử lý mẫu số 0 theo thỏa thuận hiện có. [Phân tích thiết kế](../../design/analysis.md)

## Cách chạy lại

Môi trường Windows XAMPP, PHP 8.6.0 CLI và cli-server, Node 26.14.0, Vue 3.5.47, Vite 8.4.1, MariaDB 10.4.32, Chromium 161.0.8219.4 và Playwright 1.66.1. SQL `+07:00`, PHP `Asia/Ho_Chi_Minh`, ngày mốc lấy theo server. Home có lượt trình duyệt Asia/Ho_Chi_Minh và America/Los_Angeles.

Từ thư mục gốc ở SHA nhóm muốn kiểm, thực hiện tuần tự để các bộ thử cổng 5173/8000 không tranh nhau. Các script tự tạo bản sao cấu hình và dữ liệu tạm. Dùng dữ liệu tổng hợp `example.test`.

```powershell
npm.cmd ci --prefix tests
Push-Location tests
npx.cmd playwright install chromium
Pop-Location
Push-Location final-frontend
npm.cmd ci
node --test --test-forbid-only "tests/**/*.test.js"
npm.cmd run build
Pop-Location
rg --files -g '*.php' | ForEach-Object { php -l $_; if ($LASTEXITCODE) { throw "php -l: $_" } }
php tests/php/helpers.php

$env:NO40 = '1'
$env:NO40_SHOTS = (Resolve-Path docs/testing/issue-49-uyen).Path
node tests/no35.cjs
Remove-Item Env:NO40
Remove-Item Env:NO40_SHOTS
node tests/no35.cjs
node tests/no47.cjs --shots
node tests/no48.cjs --shots
node docs/testing/issue-49-uyen/home-retest.cjs
node tests/no46.cjs
node tests/no50.cjs --integrated --upgrade --checks --t2 --shots
node docs/testing/issue-49-uyen/money.cjs
node docs/testing/issue-49-uyen/make-matrix.cjs
```

Cờ `--shots` của runner cũ ghi vào thư mục của issue gốc. Chạy ở worktree thử, sao chép ảnh cần dùng vào hồ sơ #49. Với kịch bản No35/No40, Vue ở `http://127.0.0.1:5173/` khi bật NO40, PHP worker 18351/18352 và DB 33355. No47/48/46 dùng Vue 5173, PHP chính 8000 và DB riêng theo runner. No50/mẫu tiền dùng Vue `http://127.0.0.1:18560/main/`, API `http://127.0.0.1:18550/app/controller/`, PHP worker phụ 18555, MariaDB 33550. Runner Home chạy lại trên commit test 66bbd20 dùng cùng mã ứng dụng và DB, dời Vue/PHP sang 18149/18449 và cập nhật origin loopback trong bản PHP tạm để tránh cổng No5 đang chạy. Mỗi runner xác minh `datadir`, tên DB, khóa ngoại và giờ với PHP và CLI trước khi ghi.

Nạp 01 → 02 → test 02 → 03 → test 03 → test 04 vào schema mới. Seed 1 Admin, 4 User, 48 khách, 96 đơn, 48 lần chăm sóc. Mốc seed kiểm được gồm `3 2 1 3 0`, `PASS 6 1 5 1 15`, `PASS 12 5 14 8`. Tạo User/đơn giả trên instance thử rồi đối chiếu ID ở kịch bản. Khôi phục bằng dọn fixture theo chủ trên instance thử và xác minh số dòng seed, sau đó dừng PHP, MariaDB và xóa datadir tạm có dấu nhận diện. Bắt đầu lượt mới bằng import mới. [Hướng dẫn SQL](../../../database/README.md#import-từ-db-thử-trống)

## Bằng chứng

- [Ma trận KT](cases.tsv) liên kết log và script đang chạy. Mỗi dòng là một nhóm mục có chung bằng chứng, số nhóm khác với số assertion của runner. Các dòng của Hưng để riêng theo phân công. KT-03 dùng hai thư Gmail thật Uyên kiểm hộ Hưng tại T4, cùng CI SMTP nội bộ trên SHA nền. Đồng kiểm trực tiếp việc Admin xóa User có khách ở `P-lock`; kết quả của Hưng còn chờ liên kết.
- [No40, No6–9, phiên và chăm sóc](no40.txt), [No12, đồng thời và rollback](orders.txt), [Home, No6/No11 và chăm sóc](home.txt), [Home chạy lại](home-retest.txt), [No14](report.txt), [No5](profile.txt), [tích hợp SQL 05 sau sửa runner](integrated-sql05-fixed.txt) và [điều tra lỗi thu stdout](sql05-investigation.md). Hai lượt dừng ban đầu được giữ tại [lượt đầu](integrated.txt) và [lượt chạy lại cũ](integrated-retry.txt).
- [Truy vấn SQL](snapshot.sql), [kết quả SQL trước/sau](sql-before-after.txt) và [HTTP mẫu tiền](money.txt). Nhánh U1 chọn 100.000 chưa thu, 200.000 thu 50.000, 300.000 thu đủ, 900.000 hủy. Mong đợi 3 / 600.000 / 350.000 / 250.000 dù có hai lần chăm sóc. U2 cùng KH00001, ID khác và mẫu một đơn 410.000 thu 60.000. SQL tách tổng đơn/chăm sóc trước khi JOIN; [05](../../../database/tests/05_reconcile.sql) đối chiếu cùng chủ/kỳ ở các runner tích hợp. Mẫu tiền in JSON GET đã bỏ trường phiên/form/token.
- Ảnh [Lead](lead.png), [No9 sau chăm sóc lùi ngày](care-addC.png), [No13 sau sửa](edited.png), [xung đột No13](order-conflict.png), [hủy đơn](cancelled.png), [U1 bốn đơn](money-U1.png), [U2 một đơn](money-U2.png), [No9 thông tin liên hệ](customer-detail.png) và [No8 hoàn tất](customer-edit-complete.png).
- [PHP](php.txt) lint 62/62 và helpers exit 0. [Vue](frontend.txt) npm ci exit 0, node 412/412 exit 0, build exit 0. Đây là kết quả tự động riêng. GitHub API trả 5/5 check success trên đúng SHA gồm PHP, Vue, database, integration và e2e. [CI cùng SHA](https://github.com/ngynneyu/team_19_no_3/commit/bd5b78ae7b7787cb6b8057ff044834c1e3639c70/checks)

## Kết quả và bàn giao

No40 74/74, No12 73/73, No14 58/58, No5 81/81 và ma trận bổ sung 62/62, Home 51/51 sau sửa kịch bản (ca 36), mẫu tiền và ca biên exit 0. T2 5/5. Tích hợp SQL 05 sau sửa runner đạt 60/60 nhóm, thoát 0, đi qua đủ 10 chuyển tiếp KT-06 và khôi phục 1 Admin, 4 User, 48 khách, 96 đơn, 48 chăm sóc. SQL CLI riêng đạt 31/31 nhóm. [Kết quả đối soát JSONL](sql05-samples.jsonl) · [Log tích hợp](integrated-sql05-fixed.txt) · [Log SQL riêng](sql05-cli-fixed.txt).

| Phạm vi | Đạt/tổng | Lỗi | Chưa chạy | Bị chặn |
|---|---:|---:|---:|---:|
| KT-01 | 2/3 | 0 | 1 | 0 |
| KT-02 | 5/5 | 0 | 0 | 0 |
| KT-03 | 1/2 | 0 | 1 | 0 |
| KT-04 | 14/14 | 0 | 0 | 0 |
| KT-05 | 4/4 | 0 | 0 | 0 |
| KT-06 | 2/2 | 0 | 0 | 0 |
| KT-07 | 2/2 | 0 | 0 | 0 |
| KT-08 | 3/4 | 0 | 1 | 0 |
| Uyên | 32/32 | 0 | 0 | 0 |
| Tổng | 33/36 | 0 | 3 | 0 |

Xem [nhật ký lỗi và ca chờ](defects.md), [nháp review và nội dung dán vào PR](review.md). Vinh đã ghi SHA nền và bảng tổng hợp ở #83. Vòng xác nhận ba người đang chờ, gồm bằng chứng Hưng và review PR của Uyên. Hưng còn xác nhận KT-01, No5 trong KT-03 và đồng kiểm KT-08 và review phần chăm sóc/đơn/báo cáo/Home của Uyên. Ca bắt buộc còn thiếu xác nhận nên trạng thái BB vẫn mở.

## Đường dẫn UI và HTTP

Mọi tên endpoint dưới đây nối sau `/app/controller/` trên PHP đã xác minh ở từng log. Khi gọi thủ công dùng cookie của đúng context và CSRF do cùng phiên cấp; không chép chúng vào hồ sơ.

| UI | HTTP thật | Bằng chứng đối chiếu |
|---|---|---|
| `#customers` | GET `customers.php` với `q`, `types[]`, `created_from`, `created_to`, `needs_care`, `page`, `per_page`; DELETE JSON `{id}` | [No40](no40.txt), [mẫu tiền và ca biên](money.txt). |
| `#customers/new`, `#customers/edit?id=…` | GET mở form; POST `customer-create.php` với `action=validate/create`, POST `customer-edit.php?id=…` xác nhận, PUT lưu | [Kịch bản ca biên](customers.cjs), [No40](no40.txt). |
| `#customer?id=…` | GET `customer-detail.php?id=…`, GET/POST/DELETE `customer_activity.php` | [GET chi tiết và SQL gốc](money.txt), [10 chuyển tiếp chăm sóc](home.txt), [No9](no9-appointment.png). |
| `#orders`, `#orders/new`, `#orders/edit?id=…` | GET/DELETE `orders.php`, GET/POST `order-create.php` và `order-edit.php`; `quantity`, `unit_price`, `paid_amount` | [No12 201 / 422 / 500 / đồng thời](orders.txt), [No11 lọc](home-no11-filter.png). |
| `#reports` | GET `report.php?from=Y-m&to=Y-m`; 24 tháng 200, 25 tháng 422 | [Đối chiếu No14](report.txt), [bảng tháng và top](report-three-months.png), [No11 theo kỳ](report-orders-filter.png). |
| `#home` / `#customers?needs_care=1` / `#orders?payment_status[]=1&payment_status[]=2` | GET `reminders.php` 200/403/500; không nhận ID chủ; mở links phát GET lưới với bộ lọc tương ứng | [JSON đã che](home-http.json), [12/12, hiển thị 10/10](home-12-items.png), [biên hôm qua/hôm nay/mai](home-boundaries.png), [nhắc việc sau chăm sóc](home-appointment.png). |
| `#profile` / `#login` / hai Home | GET/POST `profile.php`, POST `profile-password.php`, POST `login.php/logout.php`, GET `session.php` | [No5](profile.txt), [phiên hai vai trò](no40.txt). |
