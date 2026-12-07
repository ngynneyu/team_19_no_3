# Nhóm 19 — No.3: Quản lý khách hàng (CRM)

Đồ án cuối kỳ môn Phát triển ứng dụng web: CRM cho người bán hàng/doanh nghiệp nhỏ, xây dựng bằng **PHP, Vue và MySQL**.

| Thông tin | Giá trị |
|---|---|
| Repository | [ngynneyu/team_19_no_3_CRM](https://github.com/ngynneyu/team_19_no_3_CRM) |
| Owner | **ngynneyu** |
| Nhánh chính | **main** |
| Quyền truy cập | **Public**; push cần quyền cộng tác |
| Thư mục trên máy khởi tạo | `D:\xampp\htdocs\final_prj` |
| Vấn đáp dự kiến | **Sáng 14/01/2027 tại phòng máy**, theo thông báo giảng viên nhóm cung cấp |

**Trạng thái hiện tại:** repository đã có bộ khung PHP/Vue và tài liệu. Chưa có SQL, dữ liệu mẫu, tài khoản demo, đăng nhập/phân quyền, gửi email hay chức năng CRM. Frontend chỉ hiển thị thông báo giữ chỗ. Kết quả kiểm tra bộ khung nằm trong [bootstrap-check.md](docs/bootstrap-check.md); các checkbox nghiệp vụ trong [PROGRESS.md](PROGRESS.md) vẫn chưa hoàn thành.

## 1. Đọc yêu cầu trước khi làm

| Thứ tự | Tài liệu | Dùng để xác định |
|---|---|---|
| 1 | [assigne_list.md](docs/requirements/assigne_list.md) — phần chung và No.3 | Phần bắt buộc/nâng cao, phân công A/B/C, checkpoint, phiên bản và hồ sơ nộp |
| 2 | [Thông báo giảng viên](docs/requirements/lecturer-note.md) | Nộp link Git và nhánh chính ở checkpoint đầu; các checkpoint sau dùng cùng link; dự kiến vấn đáp |
| 3 | [Đặc tả CRM](docs/requirements/No3_quan_ly_khach_hang_crm.md) | Trường dữ liệu, validate, thao tác và quy tắc nghiệp vụ |
| 4 | [HTML minh họa](docs/requirements/No3_quan_ly_khach_hang_crm.html) | Hình dung yêu cầu và màn hình; **được dựng giao diện khác** |
| 5 | [PROGRESS.md](PROGRESS.md) | Checklist theo mảng, phụ thuộc, mốc nộp và tình trạng thực hiện |

Nếu đặc tả/HTML mô tả CSV, popup hoặc biểu đồ nhưng bảng phân công xếp chúng vào NC, giữ mức NC. Checkpoint phải nộp **đúng và đủ** phạm vi đến hạn; ưu tiên BB trước, không thêm nghiệp vụ ngoài đề.

Ba tệp yêu cầu .md/.html trong `docs/requirements/` được sao chép nguyên trạng từ tài liệu giảng viên trên máy. Bộ khung PHP cũng lấy từ bản nhóm được phát. Repository nhóm 16 chỉ được tham khảo cách tổ chức tài liệu và workflow; không lấy source ứng dụng, dữ liệu hoặc nội dung báo cáo của nhóm đó.

Thư mục nhận ban đầu `cuoi ky/` vẫn được giữ nguyên trên máy và bị Git bỏ qua để tránh đưa thêm các đề khác hoặc bản khung trùng lặp lên repository.

## 2. Bài toán và phạm vi chức năng

### 2.1. Hai loại tài khoản

| Vai trò | Phạm vi được phép |
|---|---|
| Admin | Quản lý tài khoản user: tìm kiếm, khóa/mở khóa, xóa theo ràng buộc, xử lý yêu cầu reset mật khẩu |
| User | Tự đăng ký/kích hoạt; quản lý khách hàng, chăm sóc, đơn hàng, báo cáo, nhắc việc và hồ sơ của mình |

Đây là mô hình SaaS theo đề: **mỗi user sở hữu một tập dữ liệu riêng**. Admin không được xem khách hàng/đơn hàng của user. Các bảng nghiệp vụ có `user_id`; backend lấy giá trị này từ session và kiểm tra chủ sở hữu ở từng request.

Luồng nghiệp vụ chính:

```text
Đăng ký → Email kích hoạt → Đăng nhập
                               ↓
                     Khách hàng / Lead
                         ↙           ↘
                    Chăm sóc       Đơn hàng
                         ↘           ↙
                      Báo cáo / Nhắc việc
```

### 2.2. Bắt buộc và nâng cao

**MVP nộp cuối gồm toàn bộ 28 điểm khối lượng BB** trong bảng phân công. T2 mới là mốc đầu; chỉ làm CRUD khách hàng sẽ chưa đủ đề.

| Mảng | Bắt buộc (BB) | Nâng cao (NC), làm sau BB |
|---|---|---|
| Tài khoản | Login/logout, quyền phía server, quản lý user, đăng ký/kích hoạt, email thật, hồ sơ/đổi mật khẩu | Batch/cron xóa user chưa kích hoạt |
| Khách hàng | Tìm/lọc/phân trang, thêm/sửa/xóa có ràng buộc, chi tiết và số liệu | Export CSV, import CSV có kiểm tra/transaction |
| Chăm sóc | Thêm/xóa lịch sử, cập nhật hẹn tiếp; có thể dùng route Vue riêng | Popup chăm sóc |
| Đơn hàng | Tìm/lọc/phân trang, thêm/sửa/xóa, tính tiền, trạng thái thanh toán và công nợ | Không tự thêm nghiệp vụ khác |
| Báo cáo | Thẻ số liệu, bảng tháng, top 5 khách hàng, JSON API | Bốn biểu đồ Chart.js |
| Trang chủ user | Khách đến/quá hạn chăm sóc, đơn còn nợ | Không dùng NC để thay phần BB chưa xong |

Điểm BB/NC là **điểm khối lượng để cân việc**, không phải thang điểm thi hoặc tỷ lệ tiến độ. Toàn bộ No.3 có 28 BB + 7 NC.

### 2.3. Các quy tắc cần nhớ khi viết code

- Mã khách, email và điện thoại duy nhất trong phạm vi từng user; hai user khác nhau có thể có cùng mã.
- Khách có ít nhất một thông tin liên hệ. Không xóa khách đã có đơn, kể cả đơn hủy.
- Mỗi đơn có một sản phẩm/dịch vụ nhập tự do; đề không có danh mục sản phẩm hoặc tồn kho.
- Backend tính lại thành tiền và số tiền đã thu; không tin giá trị thành tiền từ trình duyệt.
- Tạo/sửa đơn không hủy tự chuyển Lead thành khách hàng trong transaction. Hủy/xóa đơn không tự chuyển ngược.
- Lần chăm sóc mới nhất theo thời gian quyết định hẹn tiếp theo; xóa lần đó cần tính lại hẹn.
- Doanh thu bỏ đơn hủy; tổng danh sách tính trên toàn bộ kết quả lọc, không chỉ một trang.
- Quên mật khẩu chỉ ghi yêu cầu. Admin xác nhận thì hệ thống mới cấp mật khẩu mới và gửi email.
- User bị khóa phải mất quyền ở request kế tiếp; ẩn menu không thay thế kiểm tra quyền server.

Xem [analysis.md](docs/analysis.md) để đọc phân tích và các điểm nghiệp vụ còn cần làm rõ.

## 3. Thành viên, phân công và phụ thuộc

| Mã thành viên đã ghi nhận | GitHub | Vai trò |
|---|---|---|
| Thành viên 1 | Bổ sung sau | Chưa chốt |
| Thành viên 2 | Bổ sung sau | Chưa chốt |

Họ tên/MSSV được giữ ở `TEAM_LOCAL.md` trên máy, tệp này bị Git bỏ qua. Chưa xác nhận danh sách hai người đã đầy đủ hay chưa; chưa tự gán owner `ngynneyu` vào một tên thành viên.

Tài liệu giảng viên chia ba vai trò; mỗi người làm trọn mảng **DB → PHP → Vue**:

| Vai trò tài liệu | Mảng phụ trách | BB | NC | Review |
|---|---|---:|---:|---|
| A | Tài khoản, quyền, quản lý user, email, hồ sơ | 10 | 1 | Review C |
| B | Khách hàng, chi tiết/số liệu, CSV nếu làm NC | 8 | 4 | Review A |
| C | Chăm sóc, đơn hàng, báo cáo và nhắc việc | 10 | 2 | Review B |

Trong 1–2 buổi đầu, cần thống nhất SQL/dữ liệu giả lập, API và người phụ trách từng tệp dùng chung:

| Phần việc/phụ thuộc | Trách nhiệm cần chốt |
|---|---|
| Đăng nhập và helper lấy user_id từ session | A làm sớm ở T2 để B/C tích hợp |
| Bảng customers và khách mẫu | B chuẩn bị sớm cho C làm đơn/chăm sóc |
| No9 Chi tiết khách hàng | B làm trang, thông tin/số liệu/đơn hàng; C gắn khối chăm sóc |
| Nhắc việc trên Home user | A giữ khung Home, C thực hiện dữ liệu và nội dung nhắc việc |
| Auth, mail, upload, header và service API Vue | Mỗi tệp có một chủ sở hữu, thống nhất trước khi sửa |

Phân công cụ thể theo tên chỉ điền sau khi nhóm xác nhận đủ người. Checklist và điểm từng màn nằm trong [PROGRESS.md](PROGRESS.md).

## 4. Kiến trúc và cấu trúc repository

### 4.1. Luồng kỹ thuật dự kiến

```mermaid
flowchart LR
    V["Vue"] -->|"HTTP / JSON"| C["PHP Controller"]
    C --> M["Model / PDO"]
    M --> D[("Database")]
    D --> M
    M --> C
    C -->|"JSON + HTTP status"| V
```

Controller nhận request, kiểm tra quyền/validate và trả response qua helper có sẵn. Model xử lý truy vấn/transaction. Frontend sẽ dùng service gọi API khi bắt đầu nghiệp vụ; hiện chưa có service, auth, proxy hoặc Router.

Schema theo đề gồm `admins`, `users`, `customers`, `customer_activities`, `orders`. [database.md](docs/database.md) mới là phân tích dữ liệu sơ bộ; `database/` chưa chứa SQL. Không thêm bảng công ty, sản phẩm hay kho khi đề không yêu cầu.

### 4.2. Các tệp đang có

```text
final_prj/
├── .gitattributes                 # giữ byte gốc của PHP/tài liệu được phát
├── .gitignore
├── README.md
├── PROGRESS.md
├── CONTRIBUTING.md
├── final-api/
│   └── app/
│       ├── common/
│       │   ├── api.php            # JSON, lỗi và CORS
│       │   └── db.php             # kết nối PDO
│       ├── controller/
│       │   ├── common.php         # validate/phân trang mẫu
│       │   └── announcement.php   # controller mẫu, chưa phải CRM
│       └── model/
│           └── announcement.php   # model mẫu
├── final-frontend/
│   ├── .npmrc
│   ├── .nvmrc
│   ├── package.json
│   ├── package-lock.json
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── main.js
│       └── App.vue                # nội dung giữ chỗ
├── database/
│   └── README.md                  # chưa có SQL/schema/seed
└── docs/
    ├── analysis.md
    ├── database.md
    ├── testing.md
    ├── bootstrap-check.md
    └── requirements/
        ├── assigne_list.md
        ├── lecturer-note.md
        ├── No3_quan_ly_khach_hang_crm.md
        └── No3_quan_ly_khach_hang_crm.html
```

`cuoi ky/`, `TEAM_LOCAL.md`, `node_modules/`, `dist/`, `.env*` chứa bí mật và log là dữ liệu local bị bỏ qua. Không dùng `git add -f` để đưa chúng lên repo.

## 5. Phiên bản và tình trạng môi trường

| Thành phần | Bản dùng/yêu cầu | Tình trạng trên máy khởi tạo |
|---|---|---|
| PHP | **8.6.x**, trước mắt **8.6.0** theo mốc đề | Đã chốt nâng cấp; hiện vẫn 8.2.12 vì chưa tải được bản Windows chính thức |
| Vue | **3.5.47** | Đã cài và kiểm tra đúng phiên bản |
| Node.js | **26.14.0**, thuộc nhánh 26.x theo đề | Đã có đúng phiên bản |
| npm | **11.21.3** | Ghi trong packageManager, dùng cùng lockfile |
| Vite / plugin Vue | **8.4.1 / 6.1.1** | Đã cài và build bộ khung |
| Apache | XAMPP hiện có **2.4.58** | Cấu hình khởi tạo qua kiểm tra cú pháp; chưa xác minh PHP 8.6 với Apache |
| Database | MySQL; phiên bản cụ thể cần thống nhất | XAMPP có MariaDB **10.4.32**, cần xác nhận được dùng thay MySQL hay không |
| Git | Không có bản bắt buộc trong đề | Máy khởi tạo dùng 2.55.0.windows.5 |

Cấu hình phiên bản thực tế nằm tại [package.json](final-frontend/package.json), [.nvmrc](final-frontend/.nvmrc), [.npmrc](final-frontend/.npmrc) và [package-lock.json](final-frontend/package-lock.json). Dùng `npm ci` để giữ cùng cây dependency.

Nguồn chính thức: [PHP 8.6.0](https://www.php.net/releases/index.php?json&version=8.6.0), [PHP cho Windows](https://www.php.net/downloads.php?os=windows), [Node 26.14.0](https://nodejs.org/dist/v26.14.0/), [Vue 3.5.47](https://registry.npmjs.org/vue/3.5.47), [Vite 8.4.1](https://registry.npmjs.org/vite/8.4.1), [plugin Vue 6.1.1](https://registry.npmjs.org/@vitejs%2fplugin-vue/6.1.1).

**PHP 8.6 là phiên bản nhóm đã chọn.** Việc cài thực tế chưa hoàn thành: nguồn PHP trên máy hiện lỗi kết nối, chưa có archive để kiểm tra và cài. Không coi PHP 8.2.12 là đáp ứng yêu cầu 8.6.x.

## 6. Chuẩn bị máy và clone trên Windows

### 6.1. Clone vào thư mục mới

Mở PowerShell, chọn thư mục cha. Ví dụ cho thành viên chưa có checkout:

```powershell
Set-Location D:\xampp\htdocs
git clone https://github.com/ngynneyu/team_19_no_3_CRM.git
Set-Location team_19_no_3_CRM
code .
```

Repo public đọc/clone được khi chưa có quyền write. Thành viên cần được owner thêm đúng username để push nhánh. Không clone đè vào `final_prj` đang có dữ liệu. Từ đây các lệnh được ghi với giả định terminal đang ở gốc checkout.

Kiểm tra đúng repository:

```powershell
git rev-parse --show-toplevel
git branch --show-current
git remote -v
git status --short
```

### 6.2. Kiểm tra runtime

```powershell
node --version
npm --version
& 'D:\xampp\php\php.exe' --version
& 'D:\xampp\php\php.exe' --ini
& 'D:\xampp\php\php.exe' -m
```

Node cần in `v26.14.0`, npm dùng bản 11.21.3. Sau khi nâng PHP, lệnh PHP cần in `8.6.0`. Đường dẫn XAMPP có thể khác giữa các máy; thay đường dẫn theo bản cài của mình.

Nếu dùng nvm-windows đã cài sẵn, có thể chọn đúng Node bằng `nvm install 26.14.0` và `nvm use 26.14.0`. `.nvmrc` không tự chuyển phiên bản trong nvm-windows. Có thể tải Node từ nguồn chính thức ở mục 5 nếu chưa dùng nvm.

### 6.3. Tải PHP 8.6 cho Apache/XAMPP

1. Mở [trang PHP cho Windows](https://www.php.net/downloads.php?os=windows).
2. Chọn **PHP 8.6.0 → VS18 x64 Thread Safe → Zip**: `php-8.6.0-Win32-vs18-x64.zip`.
3. Đối chiếu SHA-256 của archive với nguồn chính thức trước khi chạy.

```powershell
Get-FileHash -LiteralPath 'C:\duong-dan-tai\php-8.6.0-Win32-vs18-x64.zip' -Algorithm SHA256
```

SHA-256 được nguồn chính thức công bố cho bản này:

```text
daf3639addc12197bfea7aff8797edc78939f5d8809e0cced49d899347c337b0
```

Bản Thread Safe dùng cho PHP chạy dưới dạng module Apache. Khi cài, dừng Apache, sao lưu đầy đủ PHP/config cũ, thử binary/extension/module mới trước khi chuyển. Bản VS18 cần Visual C++ v14 Redistributable phù hợp theo trang tải PHP. Không trộn DLL extension PHP 8.2 vào runtime 8.6.

**Các bước chuyển bản chưa được thực hiện trên máy khởi tạo.** Khi có archive, cần kiểm tra PHP CLI, Apache và request PHP thật; chỉ sửa trạng thái sau khi có kết quả. Tệp ZIP/runtime và bản sao lưu không đưa vào repository.

## 7. Chạy frontend Vue

Mở terminal tại gốc repo:

```powershell
Set-Location final-frontend
npm ci
npm run dev
```

Mở **http://localhost:5173/**. Vite hiện dùng host `localhost`, cổng `5173`, `strictPort: true`. Màn hình hiện chỉ có tên nhóm và thông báo bộ khung; chưa có giao diện chức năng.

- Chạy qua Vite, không mở trực tiếp `index.html` bằng `file://`.
- Nếu cổng 5173 bận, xác định tiến trình đang dùng; không tự đổi cổng rồi bỏ qua cấu hình CORS.
- `engine-strict` chặn Node sai phiên bản. Không dùng `--force` để vượt qua lỗi này.
- `.npmrc` đang tắt lifecycle scripts của dependency; không tự bật lại khi chưa xác định nhu cầu.
- Dừng bằng **Ctrl+C**.

Build và xem bản build từ terminal trong `final-frontend`:

```powershell
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Mở **http://127.0.0.1:4173/**. Preview dùng để xem output build; API hiện chỉ cho origin dev cổng 5173. `dist/` được tạo local và bị Git bỏ qua.

## 8. Chạy backend và cấu hình database

### 8.1. Apache/XAMPP

Bật Apache trong XAMPP Control Panel khi cần chạy PHP. Với checkout đang có trên máy khởi tạo, controller mẫu ở:

[http://localhost/final_prj/final-api/app/controller/announcement.php](http://localhost/final_prj/final-api/app/controller/announcement.php)

Với checkout tên `team_19_no_3_CRM`, URL tương ứng là:

[http://localhost/team_19_no_3_CRM/final-api/app/controller/announcement.php](http://localhost/team_19_no_3_CRM/final-api/app/controller/announcement.php)

Bộ khung chưa có index/router ở gốc `final-api`; mở riêng thư mục đó có thể gặp 404 hoặc không có trang ứng dụng. Controller mẫu cần database/bảng phù hợp để đọc/ghi.

### 8.2. PHP development server khi cần kiểm tra riêng

Sau khi đã có PHP đúng phiên bản và các extension, có thể dùng terminal khác ở gốc checkout:

```powershell
& 'D:\xampp\php\php.exe' -S 127.0.0.1:8000 -t final-api
```

Controller mẫu: [http://127.0.0.1:8000/app/controller/announcement.php](http://127.0.0.1:8000/app/controller/announcement.php). Dừng bằng Ctrl+C. Đây là server phục vụ phát triển local; cấu hình demo cuối cần được nhóm kiểm tra theo môi trường dùng thực tế.

### 8.3. Database

[db.php](final-api/app/common/db.php) hiện dùng cấu hình trực tiếp của starter: host `127.0.0.1`, port `3306`, database `final_course`, tài khoản local mặc định. Chưa có schema/seed hoặc database được chuẩn bị cho repo.

Khi đến bước triển khai:

1. Thống nhất MySQL/MariaDB, cấu trúc và cấu hình được phép theo bộ khung.
2. Chuẩn bị SQL/dữ liệu giả lập dùng chung, đủ chạy độc lập các chức năng đến hạn.
3. Bật database, nhập SQL đã được nhóm review, đối chiếu kết quả.
4. Kiểm tra PDO và các API trước khi đánh dấu chức năng hoàn thành.

PHP cần `PDO`, `pdo_mysql`, `mbstring`, `fileinfo`, `openssl`, `session`; `mysqli` cũng cần cho phpMyAdmin của XAMPP. Xem log Apache/PHP khi lỗi kết nối, giữ thông tin nội bộ khỏi response.

Không commit mật khẩu DB/SMTP thật. Starter hiện chưa có loader `.env`; đặt một tệp `.env` sẽ chưa làm kết nối tự thay đổi. Mọi điều chỉnh cấu hình cần phù hợp yêu cầu giữ phần chung giảng viên.

## 9. Hợp đồng API và tích hợp sau này

Các helper giảng viên đã có:

| Tệp | Trách nhiệm hiện có |
|---|---|
| [api.php](final-api/app/common/api.php) | JSON, HTTP errors, CORS allowlist và preflight |
| [db.php](final-api/app/common/db.php) | PDO, charset utf8mb4, prepared statements thực |
| [controller/common.php](final-api/app/controller/common.php) | Kiểm tra giá trị, từ khóa và phân trang mẫu |
| [controller/announcement.php](final-api/app/controller/announcement.php) | Ví dụ GET/POST/PUT/DELETE |
| [model/announcement.php](final-api/app/model/announcement.php) | Ví dụ truy vấn bằng PDO |

Giữ cấu trúc response của helper:

```json
{
  "success": false,
  "code": 422,
  "message": "Vui lòng kiểm tra dữ liệu.",
  "data": null,
  "errors": {
    "name": "Hãy nhập tên khách hàng."
  }
}
```

Đây là ví dụ hợp đồng response, chưa phải API khách hàng đã triển khai. Dùng HTTP status phù hợp; lỗi theo trường nằm trong `errors`; lỗi bất ngờ ghi log và trả thông báo công khai.

CORS hiện cho `http://localhost:5173` và `http://127.0.0.1:5173`, cho credentials và header `X-CSRF-Token`. Khi viết auth/service sau này cần gửi cookie, kiểm tra session/quyền/chủ sở hữu và CSRF ở server; chỉ có header CORS chưa tạo ra các chức năng bảo vệ này.

Helper phân trang mẫu mặc định 5 dòng; màn CRM yêu cầu 10/20 phải truyền và giới hạn tham số phù hợp trong controller nghiệp vụ.

## 10. Checkpoint, lịch và hồ sơ phải nộp

Lịch sơ bộ theo repo nhóm 16, đã được nhóm chọn làm tham khảo: **07/12/2026–10/01/2027**. Tài liệu môn học quy định cuối tuần 2/4/5; chưa có giờ chốt nộp cụ thể. Thông báo giảng viên ghi vấn đáp dự kiến **sáng 14/01/2027 tại phòng máy**.

| Mốc | Ngày kế hoạch | Phạm vi CRM cộng dồn | Hồ sơ phải có |
|---|---|---|---|
| T2 — cuối tuần 2 | 20/12/2026 | Login/logout, quyền và khung Home bằng tài khoản mẫu; danh sách/tìm kiếm khách và đơn cơ bản | Mã PHP/Vue, SQL mẫu, bảng phân công, demo; link Git và nhánh chính |
| T4 — cuối tuần 4 | 03/01/2027 | Quản lý tài khoản, đăng ký/kích hoạt/quên/reset và email thật; đủ nghiệp vụ khách, chăm sóc, đơn hàng ghi T4 | Bản đã tích hợp, SQL cập nhật, checklist theo người, danh sách lỗi còn lại |
| T5 — cuối tuần 5 | 10/01/2027 | Đủ BB, gồm hồ sơ, báo cáo và nhắc việc; sửa lỗi toàn hệ thống | Source cuối, SQL/dữ liệu giả lập, hướng dẫn/tài khoản demo, checklist BB/NC, kiểm thử, báo cáo và đóng góp từng người |
| Vấn đáp dự kiến | Sáng 14/01/2027 | Demo và giải thích phần code phụ trách | Giờ và số phòng theo thông báo tiếp theo |

Ở T2, A chưa bắt buộc hoàn thành đăng ký, email, quên mật khẩu hoặc hồ sơ. Các nghiệp vụ khó phải chạy được T4. Tỷ lệ khối lượng 20%–55%–25% không phải tỷ lệ điểm chấm.

Thông tin gửi ở checkpoint đầu:

```text
Nhóm 19 — No.3 Quản lý khách hàng
Repository: https://github.com/ngynneyu/team_19_no_3_CRM
Nhánh chính: main
```

Nhóm tự gửi thông tin này cho giảng viên; chưa ghi nhận đã gửi. Các checkpoint sau tiếp tục dùng cùng repository. **Tạo repo không thay thế các chức năng và SQL phải nộp.**

Nghiệm thu No.3: **khách hàng → đơn hàng → chăm sóc → báo cáo/nhắc việc**; dùng hai user đổi ID để kiểm tra tách dữ liệu, đối chiếu tiền/đã thu/công nợ/báo cáo với SQL mẫu. Xem [testing.md](docs/testing.md).

## 11. Workflow Git và Pull Request

`main` dành cho bản đã tích hợp. Mỗi việc tạo nhánh `feature/...`, `fix/...` hoặc `docs/...`; tạo PR vào main, đồng đội review rồi merge. Quy tắc này hiện là quy ước; chưa có branch protection hoặc CI được bật.

Ví dụ sau khi đã clone, ở gốc repo và đã xử lý các thay đổi đang làm:

```powershell
git switch main
git pull --ff-only origin main
git switch -c docs/update-readme
```

Sau khi thực hiện và kiểm tra thay đổi:

```powershell
git add README.md
git diff --cached --check
git diff --cached
git commit -m "docs: improve project setup guide"
git push -u origin docs/update-readme
```

Mở GitHub tạo PR, base `main`, compare nhánh vừa push. Mô tả việc thay đổi, cách kiểm tra và giới hạn; review đúng yêu cầu trước khi merge. Mỗi tệp dùng chung chốt một người phụ trách để giảm conflict.

Lấy thay đổi từ main khi đang ở nhánh riêng:

```powershell
git fetch origin
git merge origin/main
```

Khi conflict, dùng Source Control của VS Code đọc cả hai phía, trao đổi tác giả và sửa nội dung đúng; kiểm tra rồi stage/commit. Có thể dùng `git merge --abort` để hủy lần merge đang dở. Không dùng force push/reset --hard/clean để bỏ qua xung đột.

Hướng dẫn chi tiết: [CONTRIBUTING.md](CONTRIBUTING.md). Mỗi PR hoàn thành cần cập nhật [PROGRESS.md](PROGRESS.md) bằng kết quả thực tế; checkpoint và checkbox không tự hoàn thành vì đã tạo nhánh.

## 12. Xử lý lỗi thường gặp

| Hiện tượng | Kiểm tra/hướng xử lý |
|---|---|
| `php` không nhận trong terminal | Dùng đường dẫn đầy đủ `D:\xampp\php\php.exe`, kiểm tra `--version` và `--ini` |
| PHP vẫn hiện 8.2.12 | Việc nâng 8.6 chưa hoàn thành hoặc terminal dùng binary khác; xác minh đúng đường dẫn trước khi nghiệm thu |
| Trang tải PHP báo connection refused | Thử lại nguồn chính thức khi kết nối hoạt động hoặc tải trên máy khác; chỉ cài sau khi checksum đúng |
| npm báo EBADENGINE | Chọn Node 26.14.0 theo engine, rồi chạy lại npm ci |
| Cổng 5173 đang dùng | Xác định tiến trình; giữ origin thống nhất với CORS, không tự đổi cổng âm thầm |
| Mở API gốc không có trang | Dùng đúng URL controller mẫu ở mục 8 |
| API trả lỗi kết nối DB/500 | Kiểm tra dịch vụ database, schema/bảng và cấu hình; hiện repo chưa có SQL, đọc log để xác định nguyên nhân |
| Trình duyệt báo CORS | Kiểm tra frontend chạy đúng localhost/127.0.0.1:5173; preview 4173 chưa thuộc allowlist |
| Không push được | Kiểm tra tài khoản đăng nhập, quyền write, remote và nhánh; repo public không tự cấp quyền push |

## 13. Kết quả đã có và việc còn lại

Kết quả khởi tạo ngày **07/12/2026** được ghi tại [bootstrap-check.md](docs/bootstrap-check.md): 5 tệp PHP khớp bản phát, lint bằng PHP **8.2.12**, dependency đúng bản, frontend build đạt, HTTP entry/bundle trả 200 và audit lúc chạy báo 0 lỗ hổng. Đây là kết quả lịch sử cho bộ khung; chưa phải kiểm thử PHP 8.6 hoặc chức năng CRM.

Các việc đang chờ:

- Có archive PHP 8.6 Thread Safe đã kiểm tra checksum để hoàn thành nâng cấp và kiểm thử Apache/extensions.
- Xác nhận database và chuẩn bị SQL theo checkpoint.
- Bổ sung GitHub thành viên, xác nhận đủ người và phân công A/B/C; owner cấp quyền đúng tài khoản.
- Cấu hình gửi email thật khi triển khai phần T4.
- Làm rõ các điểm nghiệp vụ đã ghi trong analysis.md trước phần code liên quan.

Tài liệu hiện có chưa bắt buộc deploy online. Kế hoạch cơ sở là demo local với dữ liệu giả lập. Chỉ triển khai thêm theo yêu cầu checkpoint đã chốt.
