# Yêu cầu bổ sung của giảng viên

Tài liệu này bổ sung các yêu cầu áp dụng cho [bảng phân công](assigne_list.md) và [đặc tả CRM](No3_quan_ly_khach_hang_crm.md).

- Đọc kỹ yêu cầu trong assigne_list.md.
- File HTML chỉ để dễ hình dung yêu cầu và giao diện; được dựng giao diện khác.
- Dự kiến thi vấn đáp **sáng 14/01 tại phòng máy**, có hơn năm tuần từ thời điểm thông báo để làm bài. Theo ngữ cảnh học kỳ hiện tại, kế hoạch nhóm ghi năm **2027**.
- Các checkpoint phải nộp đúng và đủ yêu cầu; không làm thừa.
- Checkpoint đầu gửi link Git và nhánh chính của dự án theo nhóm; đặt tên repo theo nhóm và đề tài, ví dụ team_1_no_1.
- Các checkpoint sau giảng viên kiểm tra tại cùng link Git đó.

Thông báo chưa cho giờ chốt nộp, giờ thi chính xác hoặc số phòng máy. Ngày T2/T4/T5 trong PROGRESS là lịch nhóm tham khảo từ repo nhóm 16, không phải ngày mới được bổ sung vào thông báo này.

## Quy định về schema và mật khẩu

- **Admin:** giữ nguyên schema bảng `admins` theo đặc tả, bao gồm `admins.password VARCHAR(64)`. Xác thực mật khẩu phải tương thích với cơ chế admin hiện có.
- **User:** sử dụng `users.password VARCHAR(255)`. Mật khẩu được băm bằng `password_hash()` khi lưu và kiểm tra bằng `password_verify()` khi đăng nhập.

**Phụ thuộc triển khai:** thuật toán xác thực mật khẩu admin cần được xác định từ mã xử lý hoặc SQL mẫu của giảng viên trước khi triển khai API đăng nhập admin. Độ dài cột `password` không xác định thuật toán băm.
