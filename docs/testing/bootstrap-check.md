# Kiểm tra khởi tạo repository

Ngày kiểm tra: 07/12/2026, UTC+7. Phạm vi: bộ khung và tài liệu, chưa có nghiệm thu chức năng CRM hoặc checkpoint.

| Kiểm tra thực tế | Kết quả |
|---|---|
| Bộ khung PHP | 5/5 tệp ở final-api trùng SHA-256 với bản giảng viên trong cuoi ky/cuoi ky/final-api |
| Tài liệu nguồn | Ba tệp No.3 .md/.html và assigne_list.md khớp SHA-256 với bản được cung cấp |
| Đầu vào ban đầu | 18 tệp vẫn được giữ trong cuoi ky; thư mục nhận ban đầu bỏ qua bởi Git |
| PHP lint | 5/5 tệp không lỗi cú pháp, chạy bằng PHP XAMPP 8.2.12 |
| JavaScript | node --check đạt cho main.js và vite.config.js |
| Môi trường frontend | Node 26.14.0, npm 11.21.3; Vue 3.5.47, Vite 8.4.1, plugin Vue 6.1.1 |
| Dependencies | Có package-lock, npm ci với lifecycle scripts bị tắt, npm ls xác nhận đúng phiên bản trực tiếp |
| Build | npm run build đạt, 11 modules; tạo dist/index.html và bundle JavaScript |
| HTTP bản build | Entry HTML và bundle trả HTTP 200 trên preview 127.0.0.1:4189; tiến trình preview đã dừng sau kiểm tra |
| Dependency audit | npm audit toàn bộ dependency báo 0 lỗ hổng tại thời điểm chạy |
| Checklist nghiệp vụ | 32 checkbox chưa chọn, 0 hoàn thành |
| Thông tin thành viên | Họ tên/MSSV giữ riêng trong TEAM_LOCAL.md bị Git bỏ qua; bản public dùng mã thành viên |

Một lượt audit runtime ban đầu lỗi mạng ECONNRESET; lượt audit đầy đủ sau đó chạy thành công với 0 lỗ hổng. Không thay dependency để xử lý lỗi mạng.

## Giới hạn

- PHP 8.2.12 lint được không chứng minh đáp ứng phiên bản 8.6.x tài liệu yêu cầu. Nhóm đã chốt nâng lên 8.6.0; hiện chưa tải được archive chính thức nên chưa đổi PHP/XAMPP hoặc kiểm thử bản mới. Hướng dẫn tải được bổ sung trong README.
- Chưa tạo SQL/DB, kết nối PDO thực tế, auth, email hoặc CRUD nghiệp vụ; chưa test frontend/backend với DB.
- HTTP smoke test chỉ xác minh bản frontend giữ chỗ được phục vụ; chưa có kiểm thử trình duyệt end-to-end.
- Kiểm tra audit chỉ phản ánh advisory hiện có, không phải bằng chứng mọi dependency hoàn toàn an toàn.
- Chưa gửi link cho giảng viên hoặc mời thành viên; thông tin GitHub của thành viên sẽ bổ sung sau.
