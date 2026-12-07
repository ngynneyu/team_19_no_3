# Nhóm 19 — No.3: Quản lý khách hàng (CRM)

Repository chung: [ngynneyu/team_19_no_3_CRM](https://github.com/ngynneyu/team_19_no_3_CRM). Nhánh chính: **main**. Chế độ: **public**.

| Mã thành viên | GitHub | Vai trò |
|---|---|---|
| Thành viên 1 | Bổ sung sau | Chưa chốt |
| Thành viên 2 | Bổ sung sau | Chưa chốt |

Chưa xác nhận danh sách trên đã đầy đủ hay chưa. Tài liệu giảng viên chia A/B/C cho ba người; chưa tự gán các vai trò này cho thành viên. Họ tên/MSSV được giữ ở TEAM_LOCAL.md trên máy, tệp này bị Git bỏ qua. Owner repository là **ngynneyu**, không tự suy ra owner thuộc tên thành viên nào.

## Trạng thái

Đây là bộ khung để bắt đầu làm việc nhóm, chưa có chức năng CRM, SQL, dữ liệu mẫu, đăng nhập, email hoặc API nghiệp vụ mới. Frontend chỉ có nội dung giữ chỗ. Các đầu việc trong [PROGRESS.md](PROGRESS.md) là kế hoạch, chưa phải chức năng đã nghiệm thu.

Kết quả kiểm tra riêng cho bộ khung: [bootstrap-check.md](docs/bootstrap-check.md). Kiểm tra này không thay thế nghiệm thu T2/T4/T5.

## Nguồn yêu cầu

1. [assigne_list.md](docs/requirements/assigne_list.md): xác định BB/NC, mốc checkpoint, phiên bản và hồ sơ nộp.
2. [Thông báo giảng viên do nhóm cung cấp](docs/requirements/lecturer-note.md): checkpoint đầu nộp link Git và nhánh chính; các checkpoint sau kiểm tra cùng link; dự kiến vấn đáp sáng 14/01/2027 tại phòng máy.
3. [Đặc tả No.3 CRM](docs/requirements/No3_quan_ly_khach_hang_crm.md): quy tắc nghiệp vụ và dữ liệu chi tiết.
4. [HTML minh họa](docs/requirements/No3_quan_ly_khach_hang_crm.html): giúp hình dung; được dựng giao diện khác.

Các tệp nguồn .md/.html được chép nguyên trạng từ tài liệu giảng viên trên máy, không lấy từ repository nhóm 16. Bộ khung PHP cũng lấy từ bản được phát cho nhóm, không viết lại helper có sẵn.

Tài liệu nhận ban đầu trong `cuoi ky/` vẫn được giữ nguyên và bỏ qua bởi Git. Chỉ đưa đề No.3, bảng phân công chung và thông báo liên quan vào phần tài liệu của repository.

## Phạm vi

CRM dạng SaaS: mỗi user sở hữu tập khách hàng, lịch sử chăm sóc và đơn hàng riêng. Admin chỉ quản lý user. MVP nộp cuối phải đủ **28 điểm khối lượng BB** theo bảng phân công; 7 điểm NC chỉ xem xét sau BB. Đây không phải thang điểm thi hoặc phần trăm hoàn thành.

Xem [phân tích](docs/analysis.md), [dữ liệu sơ bộ](docs/database.md) và [kế hoạch kiểm thử](docs/testing.md).

## Cấu trúc

```text
final-api/app/common/       # DB, JSON/CORS của giảng viên
final-api/app/controller/   # validate/phân trang và controller mẫu
final-api/app/model/        # model mẫu
final-frontend/             # Vue + Vite, chưa có màn hình nghiệp vụ
database/                  # hướng dẫn; chưa tạo SQL
docs/requirements/         # nguồn yêu cầu
docs/                      # phân tích, dữ liệu, kiểm thử
PROGRESS.md                # BB/NC và checkpoint
CONTRIBUTING.md            # quy trình Git cho Windows/VS Code
```

## Phiên bản

| Thành phần | Yêu cầu/cấu hình |
|---|---|
| PHP | Theo tài liệu: 8.6.x, mốc 8.6.0; máy hiện có 8.2.12, chờ nhóm xác nhận với giảng viên |
| Vue | 3.5.47, thuộc 3.5.x theo tài liệu |
| Node.js | 26.14.0 theo tài liệu |
| npm | 11.21.3; ghi trong packageManager |
| Vite / plugin Vue | 8.4.1 / 6.1.1; công cụ khởi động frontend |
| Database | MySQL theo hướng đề xuất; XAMPP hiện có MariaDB 10.4.32, cần xác nhận có được dùng không |

Chưa nâng cấp PHP, đổi cấu hình XAMPP hoặc cài database. Không tự chọn PHP 8.2 để thay yêu cầu tài liệu. Chưa thêm Router hoặc thư viện giao diện; thêm khi thực hiện màn hình thực sự cần.

## Chạy trên Windows

### 1. Kiểm tra môi trường

Mở repository bằng VS Code, dùng terminal PowerShell:

```powershell
git --version
node --version
npm --version
& 'D:\xampp\php\php.exe' --version
```

Node phải là 26.14.0. `.nvmrc` ghi phiên bản, không tự đổi Node trong nvm-windows. PHP tại đường dẫn trên hiện là 8.2.12; giải quyết chênh lệch phiên bản với giảng viên trước khi nghiệm thu đúng môi trường.

### 2. Frontend

```powershell
Set-Location final-frontend
npm ci
npm run dev
```

Mở http://localhost:5173/. Dừng bằng Ctrl+C. Cấu hình npm tắt lifecycle scripts của dependencies; không tự bật lại nếu chưa xem xét nhu cầu.

Kiểm tra bản build:

```powershell
npm run build
npm run preview
```

Preview mặc định dùng cổng 4173; CORS của API mẫu chỉ cho localhost/127.0.0.1 cổng 5173. Dùng dev server 5173 khi tích hợp API theo bộ khung hiện có.

### 3. Backend/XAMPP

Bật Apache bằng XAMPP Control Panel khi cần chạy backend. Với checkout tại `D:\xampp\htdocs\final_prj`, controller mẫu nằm ở:

http://localhost/final_prj/final-api/app/controller/announcement.php

Nếu checkout có tên khác, thay phần `final_prj` trong URL. Bộ khung không có trang index/router ở gốc API.

`app/common/db.php` hiện cấu hình trực tiếp database `final_course`. Chưa có SQL hoặc database được chuẩn bị, nên gọi controller mẫu chưa thể chứng minh CRUD hoạt động. Không nhập mật khẩu thật vào tệp được Git theo dõi. Nếu cần đổi cơ chế cấu hình, thống nhất thay đổi tối thiểu với giảng viên; chưa thêm loader `.env` hoặc viết lại helper DB.

PDO MySQL, mbstring, fileinfo, openssl và session cần có trên máy chạy. Helper API đặt múi giờ Asia/Ho_Chi_Minh và tắt hiển thị lỗi nội bộ.

## Checkpoint và cộng tác

Lịch sơ bộ tham khảo nhóm 16: bắt đầu 07/12/2026, T2 20/12/2026, T4 03/01/2027, T5 10/01/2027. Tài liệu môn học quy định mốc cuối tuần 2/4/5; chưa có giờ chốt nộp cụ thể. Dự kiến vấn đáp **sáng 14/01/2027 tại phòng máy** theo thông báo nhóm cung cấp.

Checkpoint đầu nộp link repository này và nhánh `main`; các checkpoint sau tiếp tục dùng cùng repository. Việc tạo repo không thay thế các chức năng/SQL phải hoàn thành ở T2.

Xem [PROGRESS.md](PROGRESS.md) để theo dõi và [CONTRIBUTING.md](CONTRIBUTING.md) để clone, tạo nhánh, commit, PR và xử lý conflict. Username cộng tác viên sẽ bổ sung sau; chưa gửi lời mời hoặc cấu hình bảo vệ nhánh/CI.

Tài liệu hiện có chưa bắt buộc deploy online. Kế hoạch cơ sở là demo trên môi trường local; gửi email thật vẫn là BB.
