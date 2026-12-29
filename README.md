# No.3 — Quản lý khách hàng (CRM)

Đồ án cuối kỳ của **nhóm 19**, xây dựng ứng dụng web giúp người bán hàng và doanh nghiệp nhỏ quản lý khách hàng, lịch sử chăm sóc, đơn hàng và công nợ. Mỗi người dùng có tập dữ liệu riêng để theo dõi hoạt động và xem báo cáo.

Repository: [**ngynneyu/team_19_no_3**](https://github.com/ngynneyu/team_19_no_3) · Nhánh chính: **main** · Chế độ: **public**.

## 1. Thành viên nhóm 19

Mỗi thành viên phụ trách trọn một mảng chức năng, từ thiết kế bảng và dữ liệu mẫu đến API PHP, giao diện Vue và kiểm thử.

| Mảng | Họ và tên | MSV | GitHub | Phụ trách | Người review PR của mảng |
|---|---|---|---|---|---|
| A | Trần Hoàng Quốc Hưng | 23001891 | [thqhpla15](https://github.com/thqhpla15) | Tài khoản, phân quyền và hai trang chủ | Vinh (B) |
| B | Vũ Khắc Huy Vinh | 23001956 | [huyvinh005](https://github.com/huyvinh005) | Quản lý khách hàng và trang chi tiết | Uyên (C) |
| C | Nguyễn Tố Uyên | 23001952 | [ngynneyu](https://github.com/ngynneyu) | Chăm sóc, đơn hàng, báo cáo và nhắc việc | Hưng (A) |

Ở trang chi tiết khách hàng (No9), Vinh phụ trách thông tin, thẻ số liệu và bảng đơn hàng. Uyên phụ trách lịch sử chăm sóc trên trang này và khối nhắc việc trên trang chủ User của Hưng. Xem [phân công và tiến độ theo checkpoint](PROGRESS.md).

T2 được chia thành **11 issue**, mỗi người có **3 issue riêng và 2 issue chung**. Hưng bàn giao SQL tài khoản ở [#11](https://github.com/ngynneyu/team_19_no_3/issues/11), Vinh bàn giao SQL khách ở [#12](https://github.com/ngynneyu/team_19_no_3/issues/12), Uyên bàn giao SQL đơn và chăm sóc ở [#13](https://github.com/ngynneyu/team_19_no_3/issues/13). Uyên tổng hợp và kiểm tra bộ SQL ở [#4](https://github.com/ngynneyu/team_19_no_3/issues/4). Theo dõi hạn và phụ thuộc tại [milestone T2](https://github.com/ngynneyu/team_19_no_3/milestone/1).

### Issue T4

| Phụ trách | Chức năng bắt buộc |
|---|---|
| Hưng (A) | [#28](https://github.com/ngynneyu/team_19_no_3/issues/28), [#29](https://github.com/ngynneyu/team_19_no_3/issues/29), [#30](https://github.com/ngynneyu/team_19_no_3/issues/30), [#31](https://github.com/ngynneyu/team_19_no_3/issues/31) |
| Vinh (B) | [#32](https://github.com/ngynneyu/team_19_no_3/issues/32), [#33](https://github.com/ngynneyu/team_19_no_3/issues/33), [#36](https://github.com/ngynneyu/team_19_no_3/issues/36), [#38](https://github.com/ngynneyu/team_19_no_3/issues/38) |
| Uyên (C) | [#34](https://github.com/ngynneyu/team_19_no_3/issues/34), [#35](https://github.com/ngynneyu/team_19_no_3/issues/35), [#37](https://github.com/ngynneyu/team_19_no_3/issues/37), [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) |

Cả ba cùng nhận [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) do Hưng chủ trì. Xem [hạn và phụ thuộc T4](PROGRESS.md#t4--03012027).

## 2. Phạm vi dự án

### Đối tượng sử dụng

- **Quản trị viên (Admin):** quản lý tài khoản user, khóa/mở khóa, xóa theo ràng buộc và xử lý yêu cầu reset mật khẩu.
- **Người dùng (User):** đăng ký/kích hoạt tài khoản, quản lý khách hàng, chăm sóc, đơn hàng, báo cáo và hồ sơ của mình.

Hệ thống áp dụng mô hình SaaS theo đề: dữ liệu nghiệp vụ được phân tách theo `user_id`. Admin chỉ quản lý tài khoản, không xem khách hàng và đơn hàng của user. Backend phải kiểm tra vai trò và quyền sở hữu tại từng request.

### Chức năng bắt buộc

| Nhóm chức năng | Nội dung |
|---|---|
| Tài khoản và phân quyền | Đăng nhập/đăng xuất, kiểm tra quyền phía server, đăng ký/kích hoạt email, quên/reset mật khẩu, quản lý user và hồ sơ |
| Khách hàng | Tìm kiếm, lọc, phân trang, thêm/sửa/xóa có ràng buộc; thông tin chi tiết, số đơn và doanh thu |
| Chăm sóc khách hàng | Ghi/xóa lịch sử chăm sóc, hình thức và kết quả liên hệ; cập nhật hẹn chăm sóc tiếp theo |
| Đơn hàng và công nợ | Quản lý đơn một sản phẩm/dịch vụ, tính thành tiền, trạng thái thanh toán, đã thu/còn phải thu và chuyển đổi Lead |
| Báo cáo và nhắc việc | Thẻ số liệu, bảng theo tháng, top 5 khách hàng; khách đến/quá hạn chăm sóc và đơn còn nợ |

Luồng nghiệp vụ chính:

```text
Khách hàng/Lead → Đơn hàng và chăm sóc → Báo cáo, công nợ và nhắc việc
```

Mỗi đơn chứa một sản phẩm/dịch vụ nhập tự do; đề không có danh mục sản phẩm hoặc tồn kho. Khi có đơn không hủy, Lead được chuyển thành khách hàng. Xóa/hủy đơn không tự chuyển ngược. Khách đã có đơn, kể cả đơn hủy, không được xóa.

**Chức năng nâng cao:** import/export CSV, popup chăm sóc, bốn biểu đồ Chart.js và batch/cron xóa user chưa kích hoạt. Các chức năng này được thực hiện sau phần bắt buộc.

### Issue T5

| Phụ trách | BB | NC tùy chọn |
|---|---|---|
| Hưng (A) | [#46](https://github.com/ngynneyu/team_19_no_3/issues/46) | [#41](https://github.com/ngynneyu/team_19_no_3/issues/41) |
| Vinh (B) | [#51](https://github.com/ngynneyu/team_19_no_3/issues/51) | [#42](https://github.com/ngynneyu/team_19_no_3/issues/42), [#43](https://github.com/ngynneyu/team_19_no_3/issues/43) |
| Uyên (C) | [#47](https://github.com/ngynneyu/team_19_no_3/issues/47), [#48](https://github.com/ngynneyu/team_19_no_3/issues/48), [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) | [#44](https://github.com/ngynneyu/team_19_no_3/issues/44), [#45](https://github.com/ngynneyu/team_19_no_3/issues/45) |

Cả ba cùng nhận [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) do Vinh chủ trì kiểm thử và [#52](https://github.com/ngynneyu/team_19_no_3/issues/52) do Hưng chủ trì nộp bài. Xem [bảng T5](PROGRESS.md#t5--10012027) và [bảng NC](PROGRESS.md#nc-tùy-chọn-tại-t5).

## 3. Công nghệ và kiến trúc

| Thành phần | Công nghệ / phiên bản | Vai trò |
|---|---|---|
| Backend | PHP **8.6.x**, mốc **8.6.0** | Xử lý request theo Model–Controller |
| Frontend | Vue **3.5.47** | Giao diện ứng dụng |
| Môi trường JavaScript | Node **26.14.0**, npm **11.21.3** | Quản lý phụ thuộc và công cụ frontend |
| Công cụ build | Vite **8.4.1**, plugin Vue **6.1.1** | Chạy phát triển và build Vue |
| Database | MySQL, PDO `pdo_mysql` | Lưu trữ và truy vấn dữ liệu |
| Quản lý mã nguồn | Git và GitHub | Nhánh chức năng, Pull Request và review |

```text
Vue → HTTP / JSON API → PHP Controller → Model / PDO → MySQL
```

Vue hiển thị dữ liệu và gọi API. Controller nhận request, kiểm tra dữ liệu/quyền và trả JSON; Model thực hiện truy vấn và transaction. Backend sử dụng bộ khung DB, JSON/CORS và validate/phân trang do giảng viên cung cấp.

**Trước khi chạy API No13 trên DB cũ**, kiểm tra [migration 040](database/README.md#no13) cho `orders.edit_version`. DB tạo mới từ 03 đã có cột này.

Các bảng theo đề: `admins`, `users`, `customers`, `customer_activities`, `orders`. Cấu trúc và ràng buộc được mô tả trong [tài liệu thiết kế dữ liệu](docs/design/database.md).

## 4. Cấu trúc repository

```text
final_prj/
├── .gitattributes
├── .gitignore
├── README.md
├── PROGRESS.md
├── CONTRIBUTING.md
├── database/
│   └── README.md                 # Hướng dẫn chuẩn bị cơ sở dữ liệu
├── docs/
│   ├── requirements/             # Đặc tả và yêu cầu đề tài
│   ├── design/                   # Phân tích, dữ liệu và API
│   ├── planning/                 # Kế hoạch checkpoint
│   ├── testing/                  # Kiểm thử và minh chứng
│   └── README.md                 # Mục lục tài liệu
├── final-api/
│   └── app/
│       ├── common/               # kết nối PDO và JSON/CORS
│       ├── controller/           # validate/phân trang và controller mẫu
│       └── model/                # model mẫu
└── final-frontend/
    ├── .npmrc
    ├── .nvmrc
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── vite.config.js
    └── src/
        ├── App.vue               # Component gốc của ứng dụng
        └── main.js
```

`cuoi ky/` là thư mục tài liệu nhận ban đầu, được giữ trên máy và bỏ qua bởi Git. Dependency, output build, log, cấu hình nhạy cảm và `TEAM_LOCAL.md` cũng không đưa vào repository.

## 5. Cài đặt và khởi chạy

### 5.1. Yêu cầu môi trường

- PHP **8.6.0**, các extension `PDO`, `pdo_mysql`, `mbstring`, `fileinfo`, `openssl` và `session`.
- Node **26.14.0**, npm **11.21.3**.
- MySQL theo cấu hình nhóm thống nhất, Git và Apache/XAMPP nếu chạy bằng Apache.

Lấy mã nguồn vào thư mục mới trên Windows:

```powershell
Set-Location D:\xampp\htdocs
git clone https://github.com/ngynneyu/team_19_no_3.git
Set-Location team_19_no_3
code .
```

Với XAMPP, đặt checkout trong thư mục `htdocs` và chọn thư mục mới khi clone.

Kiểm tra môi trường:

```powershell
& 'D:\xampp\php\php.exe' --version
& 'D:\xampp\php\php.exe' -m
node --version
npm --version
git --version
```

Thay đường dẫn PHP theo bản cài trên máy mình. Node được khai báo tại [.nvmrc](final-frontend/.nvmrc) và [package.json](final-frontend/package.json); nvm-windows không tự đổi phiên bản chỉ vì có `.nvmrc`.

Tải PHP từ [nguồn chính thức cho Windows](https://www.php.net/downloads.php?os=windows). Với module Apache, chọn **PHP 8.6.0 → VS18 x64 Thread Safe → Zip**, tệp `php-8.6.0-Win32-vs18-x64.zip`. Đối chiếu checksum trên trang tải trước khi cài; sao lưu PHP/config và kiểm tra CLI, extension, Apache khi chuyển phiên bản.

### 5.2. Frontend

Từ gốc repository:

```powershell
Set-Location final-frontend
npm ci
npm run dev
```

Mở **http://localhost:5173/**. Vite cố định cổng 5173 với `strictPort`; dừng bằng **Ctrl+C**.

Dùng [package-lock.json](final-frontend/package-lock.json) và `npm ci` để thống nhất dependency giữa các máy. [.npmrc](final-frontend/.npmrc) bật kiểm tra phiên bản Node và tắt lifecycle scripts của dependency.

Build và xem bản biên dịch, chạy trong `final-frontend`:

```powershell
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Bản preview chạy tại **http://127.0.0.1:4173/**. Khi tích hợp API, dùng frontend cổng **5173** theo allowlist CORS hiện có.

### 5.3. Backend và database

Với XAMPP, bật Apache. Nếu checkout nằm tại `D:\xampp\htdocs\final_prj`, endpoint mẫu là:

[http://localhost/final_prj/final-api/app/controller/announcement.php](http://localhost/final_prj/final-api/app/controller/announcement.php)

Nếu thư mục checkout là `team_19_no_3`, thay phần `final_prj` trong URL theo tên đó. Có thể chạy PHP development server từ terminal khác tại gốc repo, sau khi có PHP đúng bản:

```powershell
& 'D:\xampp\php\php.exe' -S 127.0.0.1:8000 -t final-api
```

- Backend local: **http://127.0.0.1:8000**.
- Endpoint mẫu: **http://127.0.0.1:8000/app/controller/announcement.php**.
- Cấu hình PDO tại [db.php](final-api/app/common/db.php): host `127.0.0.1`, port `3306`, database `final_course`, tài khoản mặc định cho môi trường local.

Chuẩn bị database và các bảng tương ứng trước khi sử dụng API đọc/ghi. Xem [thiết kế dữ liệu](docs/design/database.md) và [hướng dẫn database](database/README.md) để thống nhất cấu trúc và dữ liệu mẫu.

CORS backend cho phép `http://localhost:5173` và `http://127.0.0.1:5173`. Sử dụng frontend ở cổng **5173** khi tích hợp API và truy cập đúng đường dẫn controller.

Các thông số kết nối database được khai báo tại [db.php](final-api/app/common/db.php). Cấu hình môi trường cần thống nhất với phần chung được giảng viên cung cấp; giữ mật khẩu DB/SMTP thật ngoài Git **và ngoài document root của web server** (không lưu `.env` trong `final-api/` hoặc trong thư mục checkout dưới `htdocs`).

Cấu hình SMTP từ [final-api/.env.example](final-api/.env.example) (backend ưu tiên biến môi trường OS, sau đó đến `APP_ENV_FILE`, rồi đến `~/.config/team_19_crm/.env` hoặc `%USERPROFILE%\.config\team_19_crm\.env` và tự bỏ qua mọi file nằm trong repo hoặc `DOCUMENT_ROOT`):

- **PHP development server:** Sao chép `final-api/.env.example` ra ngoài repo (ví dụ `~/.config/team_19_crm/.env`, đặt quyền đọc riêng bằng `chmod 600`), hoặc truyền trực tiếp biến môi trường / `APP_ENV_FILE` trong terminal trước khi chạy `php -S`.
- **Liên kết kích hoạt (No3/No4) & đồng bộ hostname:** Đặt `APP_API_BASE_URL` (ví dụ `http://127.0.0.1:8000` với PHP dev server hoặc `http://localhost/team_19_no_3/final-api` với XAMPP) và `APP_FRONTEND_URL` (mặc định `http://localhost:5173`) trong file cấu hình **ngoài repo / ngoài web root**. Dùng thống nhất cùng một hostname (`localhost` hoặc `127.0.0.1`) giữa URL mở Vue, `APP_FRONTEND_URL`, và `VITE_API_BASE_URL` (nếu khai báo) để tránh lệch cookie phiên và lỗi kiểm tra hostname của `api.js`.
- **XAMPP / Apache:** Lưu file cấu hình ở ngoài `htdocs` (ví dụ `D:\crm-secrets\team_19_crm.env`), khai báo `SetEnv APP_ENV_FILE "D:/crm-secrets/team_19_crm.env"` (hoặc từng biến `SetEnv SMTP_*`) trong `httpd.conf` / VirtualHost rồi khởi động lại Apache.
- **Kiểm tra nhanh bằng dữ liệu giả:** Đặt tạm `SMTP_PASS=dummy-only` trong file ngoài web root để thử nạp cấu hình và xác nhận truy cập `http://127.0.0.1:8000/.env` (hoặc URL `/.env` tương ứng trên Apache) trả `404`, không lộ nội dung bí mật.

## 6. Quy trình phát triển và checkpoint

### Nhánh và Pull Request

Mỗi việc dùng một nhánh tạo từ `main` mới nhất:

```powershell
git switch main
git pull --ff-only origin main
git switch -c feature/customer-interface
```

Sau khi triển khai, kiểm tra thay đổi, commit và push nhánh, rồi mở PR vào `main`. PR cần nêu phạm vi, cách kiểm tra và phần còn lại. Review trước khi merge; cập nhật tiến độ bằng kết quả thực tế.

Cả nhóm thống nhất cấu trúc dữ liệu, URL, định dạng JSON và quy tắc kiểm tra đầu vào. Hưng cung cấp hàm lấy `user_id` từ phiên đăng nhập. Vinh chuẩn bị bảng `customers` và dữ liệu mẫu để Uyên triển khai đơn hàng và chăm sóc. Mỗi người kiểm tra luồng Vue → PHP → DB của mảng mình trước khi gửi PR cho người review ở mục 1.

Xem [CONTRIBUTING.md](CONTRIBUTING.md) để đọc hướng dẫn commit, PR, review, cập nhật nhánh và xử lý conflict.

### Lịch và hồ sơ nộp

Kế hoạch thực hiện kéo dài 5 tuần, từ **07/12/2026 đến 10/01/2027**, với các checkpoint cuối tuần 2, 4 và 5.

| Mốc | Ngày kế hoạch | Yêu cầu chính |
|---|---|---|
| [T2](https://github.com/ngynneyu/team_19_no_3/milestone/1) | 20/12/2026 | Login/logout, quyền và khung Home bằng tài khoản mẫu; tìm kiếm khách/đơn cơ bản; SQL mẫu, phân công và demo |
| [T4](https://github.com/ngynneyu/team_19_no_3/milestone/2) | 03/01/2027 | Nghiệp vụ chính đã tích hợp; quản lý tài khoản và email thật; SQL cập nhật, checklist và lỗi còn lại |
| [T5](https://github.com/ngynneyu/team_19_no_3/milestone/3) | 10/01/2027 | Đủ BB, báo cáo/nhắc việc/hồ sơ; kiểm thử, mã nguồn, SQL, hướng dẫn, tài khoản demo, báo cáo và đóng góp từng người |
| Vấn đáp dự kiến | Sáng 14/01/2027 | Tại phòng máy; giờ/số phòng theo thông báo tiếp theo |

Các checkpoint cộng dồn; các nghiệp vụ chính phải chạy được ở T4. Phạm vi chi tiết từng mốc được đối chiếu theo [assigne_list.md](docs/requirements/assigne_list.md).

Thông tin gửi ở checkpoint đầu:

```text
Nhóm 19 — No.3 Quản lý khách hàng
Repository: https://github.com/ngynneyu/team_19_no_3
Nhánh chính: main
```

Các checkpoint sau giảng viên kiểm tra tại cùng repository.

Luồng nghiệm thu: **khách hàng → đơn hàng → chăm sóc → báo cáo/nhắc việc**. Kiểm tra hai user không truy cập chéo dữ liệu và đối chiếu tiền/công nợ/báo cáo với SQL mẫu.

## 7. Tài liệu dự án

| Tài liệu | Nội dung |
|---|---|
| [Mục lục tài liệu](docs/README.md) | Tra cứu theo chủ đề và checkpoint |
| [Đặc tả CRM](docs/requirements/No3_quan_ly_khach_hang_crm.md) | Nghiệp vụ, dữ liệu, validate và thao tác từng màn hình |
| [assigne_list.md](docs/requirements/assigne_list.md) | Yêu cầu chung, BB/NC, phân chia mảng chức năng và checkpoint |
| [Thông báo giảng viên](docs/requirements/lecturer-note.md) | Quy định nộp link/nhánh chính và thời gian vấn đáp dự kiến |
| [HTML tham khảo](docs/requirements/No3_quan_ly_khach_hang_crm.html) | Minh họa yêu cầu và giao diện; được dựng giao diện khác |
| [PROGRESS.md](PROGRESS.md) | Phân công thực tế, checklist và tiến độ |
| [Kế hoạch checkpoint](docs/planning/checkpoint-plan.md) | Issue T2, T4, T5 đã giao, người nhận, hạn, phụ thuộc và tiêu chí nghiệm thu |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Quy trình Git, PR và phối hợp trong nhóm |
| [Phân tích yêu cầu](docs/design/analysis.md) | Phạm vi, quy tắc và các điểm cần làm rõ |
| [Dữ liệu sơ bộ](docs/design/database.md) | Các bảng, quan hệ và ràng buộc dự kiến |
| [Kế hoạch kiểm thử](docs/testing/testing.md) | Các trường hợp cần kiểm tra khi triển khai |
| [Kiểm tra bộ khung](docs/testing/bootstrap-check.md) | Kết quả khởi tạo và giới hạn kiểm tra |
