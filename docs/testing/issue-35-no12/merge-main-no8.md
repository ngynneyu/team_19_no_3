# Tích hợp main sau No8 vào nhánh #35

Nhánh `feature/35-create-order`, [PR #61](https://github.com/ngynneyu/team_19_no_3/pull/61), tích hợp `origin/main` tại `2a12341` (#62, #63).

- Giữ CustomerForm dùng chung cho thêm/sửa khách từ #62 và OrderCreate từ #35.
- Dùng routeCustomerId của main, giữ bộ chọn customer_id riêng của đơn hàng.
- Dùng chung formSessionState và recheckFormSession cho No7, No8 và No12. Giữ xử lý lỗi phiên ban đầu của No8 và thông báo đổi phiên đang tải No12.
- Giữ sidebar sửa khách và tạo đơn đúng khu vực. Hợp nhất đủ test và validation của cả hai nhánh.
- Thêm hồi quy cho ba màn hình khi đổi A sang B sau lỗi 500, ẩn form cũ trong lúc kiểm tra và loại bỏ bản nháp của A.

## Kết quả

PHP lint 36/36. Helpers 53/53. Hoạt động khách 29/29 và rollback 3/3. Frontend 191/191, không bỏ qua test. Production build đạt.
No12 trình duyệt Chromium 151.0.7922.34 đạt 70/70, gồm hai worker ghi đồng thời, rollback, đổi chủ, retry, mất phản hồi và 375px.
SQL 02, 03, 04 đạt. Phiên đăng nhập 11/11, logout 6/6, đăng ký 90/90, quên mật khẩu 90/90. No8 HTTP/SQL đạt toàn bộ, gồm khác chủ, ID trùng, mã trùng sau xác nhận, xóa sau xác nhận, đổi loại và giữ các dữ liệu liên quan. CORS 204 và GET sai ID 422 đạt.

[Log đầy đủ](merge-main-no8.log.txt). Log là đầu ra của cây mã đã hợp nhất, trước commit chứa tài liệu minh chứng. SHA commit và CI được ghi trên PR.

Các bộ tích hợp tạo MariaDB tạm, đối chiếu datadir của CLI và hai worker trước khi ghi. Chỉ bản sao final-api dùng DB tạm. Khác biệt tham số base URL giữa auth_session và logout_home được cấu hình riêng trong runner bổ sung. Cả hai lượt đã dọn instance, session và build thử.

Kiểm thử nghiệp vụ dùng MariaDB, chưa chạy riêng trên MySQL. Không merge PR và không đóng issue.
