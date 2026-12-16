# Phân tích sơ bộ — No.3 CRM

## Căn cứ và phạm vi

Nhóm đã xác nhận bộ tài liệu trong requirements/ đang áp dụng. assigne_list.md quyết định BB/NC, checkpoint và yêu cầu chung. Đặc tả No.3 cung cấp nghiệp vụ chi tiết. HTML là minh họa, không bắt buộc sao chép giao diện. Thông báo giảng viên yêu cầu đúng/đủ checkpoint, không làm thừa.

Mục tiêu: CRM cho người bán/doanh nghiệp nhỏ, mỗi user có tập dữ liệu riêng. User là đơn vị sở hữu dữ liệu; không thêm bảng công ty, sản phẩm, tồn kho hoặc thanh toán trực tuyến.

## Vai trò và luồng

| Vai trò | Quyền |
|---|---|
| Chưa đăng nhập | Đăng ký, kích hoạt, đăng nhập và gửi yêu cầu quên mật khẩu |
| Admin | Quản lý user, không xem dữ liệu CRM của user |
| User hoạt động | Khách hàng, chăm sóc, đơn hàng, báo cáo/nhắc việc và hồ sơ của mình |

Luồng chính: đăng ký → email kích hoạt → đăng nhập → khách hàng → đơn hàng/chăm sóc → báo cáo/nhắc việc. Các form được chỉ định dùng nhập → xác nhận → hoàn tất; validate phía PHP ở bước xác nhận và kiểm tra lại trước lưu.

## Yêu cầu bắt buộc của No.3

| ID | Chức năng | Vai trò | Mốc | Căn cứ |
|---|---|---|---|---|
| CRM-01 | Login/logout, quyền, hai Home; quên mật khẩu ghi yêu cầu | Admin/User | T2/T4 | No1 |
| CRM-02 | Quản lý user, khóa/mở khóa/xóa có ràng buộc, reset và email | Admin | T4 | No2 |
| CRM-03 | Đăng ký/kích hoạt email thật, token một lần 24 giờ | Chưa đăng nhập | T4 | No3/No4 |
| CRM-04 | Hồ sơ, avatar, đổi mật khẩu | User | T5 | No5 |
| CRM-05 | Tìm/lọc/phân trang, thêm/sửa/xóa và chi tiết khách | User | T2 cơ bản/T4 đủ | No6–No9 |
| CRM-06 | Chăm sóc và hẹn tiếp theo | User | T4 | No9 |
| CRM-07 | Tìm/lọc/phân trang và CRUD đơn, tổng tiền/công nợ | User | T2 cơ bản/T4 đủ | No11–No13 |
| CRM-08 | KPI, bảng tháng và top 5; nhắc việc Home | User | T5 | No14/Home/phân công |

NC: export (1), import (3), batch dọn user (1), popup chăm sóc (1), bốn biểu đồ (1). Đủ BB là MVP nộp cuối; T2 là một bước đầu, không phải toàn bộ MVP.

## Quy tắc dữ liệu

- Lấy user_id từ session; lọc theo chủ sở hữu cho đọc/ghi/xóa và cả báo cáo. ID của user khác xử lý như không tồn tại.
- Login tìm users trước, chỉ thử admins nếu không tồn tại user; tách session admin/user, regenerate ID sau đăng nhập. Đọc lại status user mỗi request.
- User dùng `password_hash()` / `password_verify()` với `users.password varchar(255)`. Giữ nguyên schema bảng `admins`, gồm `password varchar(64)`, và cơ chế mật khẩu cũ theo [quy định về schema và mật khẩu](../requirements/lecturer-note.md).
- Khách có ít nhất một email/phone/Facebook. Chuẩn hóa liên hệ, kiểm tra duy nhất theo user; liên hệ trống lưu NULL.
- Mã KH + 5 số và DH + 6 số theo từng user, kiểm tra duy nhất và xử lý đồng thời trong transaction.
- Khách đã có đơn, kể cả hủy, không được xóa. Xóa khách hợp lệ và lịch sử chăm sóc trong cùng transaction. User có khách thì khóa thay vì xóa.
- Mỗi đơn một sản phẩm nhập tự do. Server tính total_amount, chuẩn hóa paid_amount theo trạng thái; không tin thành tiền client gửi.
- Đơn không hủy chuyển Lead thành khách trong cùng transaction. Hủy/xóa đơn không tự chuyển ngược.
- Hẹn theo lần chăm sóc có activity_at mới nhất; xóa lần mới nhất phải tính lại hẹn. Không ghi đè bằng lần được nhập lùi ngày.
- Doanh thu theo order_date, bỏ đơn hủy; báo cáo trả đủ tháng bằng 0, mặc định 12 tháng và tối đa 24 tháng.
- Quên mật khẩu chỉ bật cờ; admin xử lý mới sinh mật khẩu và gửi email. Giữ nguyên trạng thái DB khi gửi reset lỗi theo đặc tả.

## Yêu cầu chung và đề xuất kỹ thuật

PHP/Vue đúng phiên bản tài liệu; Vue gọi API xuống DB, gửi email thật, dùng bộ khung giảng viên. Chưa nâng PHP hoặc thay helper được phát.

Đề xuất: Vue/Vite; Router khi có nhiều màn hình; PHP Controller → Model/PDO → MySQL. Controller validate/quyền/HTTP; Model SQL và nghiệp vụ dữ liệu, transaction khi cần. API giữ success/code/message/data/errors của api.php. GET đọc, POST thêm, PUT sửa, DELETE xóa theo mẫu controller đã có.

Session cookie HttpOnly/SameSite, Secure khi dùng HTTPS; CSRF token cho request thay đổi dữ liệu. Dùng CORS allowlist có sẵn, fetch gửi credentials khi tích hợp. Chưa viết auth/service hoặc thay CORS.

Phi chức năng: validate server, prepared statements, escape nội dung bằng Vue; avatar kiểm tra phần mở rộng/MIME/dung lượng. Phân trang 10/20 cho các danh sách được yêu cầu, index theo user/ngày, số tổng trên toàn kết quả. Có loading/empty/error, lỗi theo trường, xác nhận trước xóa và responsive. Dữ liệu demo giả lập; không đưa bí mật/PII thật vào Git hoặc log.

Tái lập môi trường bằng lockfile/README, SQL và dữ liệu chung khi đến bước triển khai. Đây là kế hoạch, chưa kiểm thử nghiệp vụ.

## Điểm cần làm rõ trước phần code liên quan

1. Nhóm đã chọn nâng PHP lên 8.6.x, trước mắt 8.6.0; máy vẫn 8.2.12 do chưa tải được archive chính thức. Cài đặt/kiểm thử còn chờ tệp tải. MariaDB 10.4.32 có được dùng thay MySQL vẫn cần xác nhận.
2. Thuật toán xác thực mật khẩu admin: cần đối chiếu mã xử lý hoặc SQL mẫu của giảng viên trước khi triển khai API đăng nhập admin. Giữ nguyên schema bảng admins theo quy định.
3. No8 bắt buộc mã khi sửa, nhưng bảng UPDATE ghi để trống tự sinh. Đề xuất chỉ tự sinh lúc thêm; chưa triển khai quyết định này.
4. Chuyển thủ công khách đã có đơn về Lead và converted_at; tỷ lệ chuyển đổi khi khách mới bằng 0, hoặc chuyển đổi thuộc khách cũ. Cần chốt cách nghiệm thu theo công thức đề.
5. Nếu hai lần chăm sóc cùng activity_at, cần thống nhất thứ tự phụ để xác định lần mới nhất.

Tách các quyết định này khỏi phần yêu cầu đã rõ; không tự thêm nghiệp vụ để lấp chỗ trống.
