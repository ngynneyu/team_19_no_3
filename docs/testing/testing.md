# Kế hoạch kiểm thử CRM

Đây là kế hoạch cho giai đoạn triển khai, chưa có kết quả nghiệp vụ. Mỗi PR ghi bước kiểm tra, dữ liệu, kết quả mong đợi/thực tế và lỗi còn lại. Chỉ cập nhật hoàn thành sau khi chạy và review.

| Nhóm | Trường hợp tối thiểu |
|---|---|
| Tài khoản | Login/logout, sai vai trò, khóa user có session, đăng ký/email trùng, token sai/hết hạn/đã dùng, đổi mật khẩu |
| Email | Kích hoạt và reset gửi thật; lỗi gửi không để lại trạng thái sai; quên mật khẩu không tự gửi mail |
| Khách hàng | Thêm/sửa/tìm/lọc/phân trang/xóa, liên hệ thiếu/sai/trùng; mã trùng trong user bị chặn, user khác được dùng cùng mã |
| Chăm sóc | Thời gian tương lai, hẹn không sau chăm sóc, nhập lùi ngày, xóa lần mới nhất và tính lại hẹn |
| Đơn hàng | Số lượng/giá sai, vượt giới hạn tiền, trạng thái/paid_amount, mã đồng thời, khách khác chủ, Lead chuyển đổi và hủy/xóa không tự quay về Lead |
| Ràng buộc | Không xóa khách đã có đơn kể cả hủy; không xóa user có khách; rollback khi một thao tác trong transaction thất bại |
| Báo cáo/nhắc việc | Đối chiếu SQL mẫu; tổng toàn kết quả thay vì một trang; bỏ đơn hủy; tháng không có dữ liệu; công nợ; hẹn hôm nay/quá hạn |
| Bảo mật bắt buộc | Hai user đổi ID ở chi tiết/sửa/xóa khách, đơn, chăm sóc và báo cáo; không xem/sửa/xóa chéo. Gọi API trực tiếp sai vai trò phải bị chặn |
| Đầu vào | SQL injection/XSS, CSRF thao tác ghi, tệp avatar sai MIME/kích thước; lỗi JSON/HTTP không lộ nội bộ |
| Tích hợp | Vue → PHP → DB, loading/empty/error, form giữ dữ liệu, responsive, clone mới cài/chạy được trên XAMPP theo README |

Nếu làm NC, bổ sung CSV injection/trùng tệp/rollback import, popup và Chart.js; batch chỉ CLI, đúng điều kiện và log. Không dùng kết quả kiểm tra khung để đánh dấu các ca này đã đạt.

Kiểm tra tĩnh khi sửa: PHP lint cho tệp liên quan, npm build khi sửa frontend. Kiểm tra API/DB và thao tác trình duyệt phải bổ sung khi đã có chức năng thật; build hoặc lint không thay thế nghiệm thu nghiệp vụ.
