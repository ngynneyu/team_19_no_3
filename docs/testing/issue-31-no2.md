# No2 · Quản lý user · #31

[PR #70](https://github.com/ngynneyu/team_19_no_3/pull/70) · Kiểm tra local trên Windows với PHP 8.6.0, MySQL 8.4.11, Mailpit, Node 26.14.0 và Edge.

## Triển khai

- DB đã tạo từ bản cũ cần chạy [migration 031](../../database/migrations/031_session_version.sql) một lần trước khi cập nhật API. Đã kiểm tra nâng cấp trên bản SQL cũ, cả 4 user mẫu có phiên bản 0. DB mới dùng thẳng `database/01_admins_users.sql`.
- Khi khóa, cùng lệnh UPDATE tăng `users.session_version`. Các phiên cũ không còn hợp lệ kể cả khi mở khóa trước request tiếp theo.
- Xóa avatar sau commit. Nếu cả ba lần thử đều thất bại, API báo cần dọn lại và log ghi mã tham chiếu. Sau khi giải phóng file, chạy `php final-api/bin/retry_avatar.php <ref>` với mã trong log trên đúng máy chủ và DB. Lệnh từ chối xóa file còn được user tham chiếu.
- Đăng nhập Admin rồi mở Quản lý user tại `http://127.0.0.1:5173/#users`. API thử ở `http://127.0.0.1:18770/app/controller/users.php`. Dùng bản sao PHP trỏ vào MySQL riêng, đối chiếu marker CLI và HTTP trước khi ghi. Không chạy test trên DB sử dụng thật.

## Kết quả local

| Ca | Kết quả quan sát |
| --- | --- |
| PHP lint, helpers | 49/49 tệp, 69/69 kiểm tra |
| No2 với 22 user thử, HTTP, SQL và Mailpit | 123/123, gồm lọc, phân trang, quyền, CSRF, thu hồi phiên, rollback và reset đồng thời |
| No8 sau khi tách helper HTTP | Đạt, đã dọn dữ liệu thử |
| Frontend | 262/262 và build thành công |
| Quay lại #users khi thiếu sự kiện storage | Edge và test Vue xác nhận ẩn danh sách cũ, bỏ GET muộn, mất mạng hiện Thử lại, thử lại kiểm tra phiên trước khi tải |
| Quay lại cùng phiên Admin trong lúc Reset | Edge, 23 user thử, từ khóa và hai bộ lọc, trang 2 với 20 dòng. Giữ chậm phản hồi POST rồi đổi tab. Trở lại vẫn đúng bộ lọc, trang, số dòng và thông báo. Thử lại sau lỗi mạng vẫn chỉ 1 POST, SQL còn 22 cờ |
| Xác minh phiên khi thao tác đang chờ | 7 test Vue cho kết quả đến sớm hoặc muộn, lỗi 502, mất mạng, đăng nhập lại, 401 và CSRF đang chờ. API kiểm tra mã phiên Admin ổn định và thay đổi sau lần đăng nhập mới |
| Xóa hai user cùng avatar | File còn sau lần xóa đầu, được dọn sau lần cuối. CLI dọn lại dùng chung kiểm tra tham chiếu |
| Khóa file khi dọn fixture trên Windows | Đoạn cleanup báo lỗi và thoát 255, không in ALL PASSED. Lần chạy bình thường dọn xong mới báo đạt |
| HTTP Delete | Thiếu CSRF 403, có khách 409 giữ khách, user trống 200 và SQL còn 0 dòng, xóa lại 404 |
| HTTP Reset qua Mailpit | Sai CSRF 403, thiếu cờ 409, thành công 200 đúng email, lặp 409. Kiểm tra mật khẩu qua API đăng nhập |
| Ép assertion lỗi sau khi tạo khách | Tiến trình thoát lỗi, còn 0 user và 0 khách thử, 0 thư mục fixture |
| Khóa file trên Windows | Helper trả false, giải phóng khóa và chạy CLI dọn lại thành công |
| Edge, Vue → PHP → MySQL | Hủy đủ 4 hộp thoại không ghi, mở ảnh gốc và đóng bằng cả 3 cách, F5 mất mạng thử lại thành công, 401 hiện đăng nhập |
| Khóa User đang mở No6 | Tải lại No6 yêu cầu đăng nhập. Phiên không gửi request trong lúc khóa cũng bị từ chối sau mở khóa |
| Xóa có khách và không có khách | 409 giữ user và ảnh, 200 xóa user trống và ảnh |
| Ép lỗi SMTP qua server thử cổng 18774 rồi thử lại | 502 giữ nút Reset, lần sau 200 hiện email và ẩn nút. Kiểm tra SQL xác nhận rollback và commit |
| Hai phiên Admin gửi reset cùng cờ | HTTP 200 và 409, SQL cờ 0, Mailpit nhận 1 thư. Hai worker DB riêng kiểm tra khóa dòng InnoDB |

## Chạy lại

Từ gốc repo chạy `php tests/php/helpers.php`. Trong `final-frontend` chạy `npm ci`, `node --test --test-forbid-only "tests/**/*.test.js"` và `npm run build`. Với dịch vụ thử riêng như cấu hình CI, chạy `bash tests/ci/run.sh integration` từ gốc repo. Suite No2 dùng `CRM_RUN_DB_TESTS=1`, `CRM_TEST_DB_MARKER`, `CRM_TEST_BASE_URL` trỏ vào thư mục controller, `MAILPIT_URL` và SMTP thử. PHP server cũng phải trỏ tới Mailpit với SMTP_ENCRYPTION=none và MAIL_FROM_ADDRESS=ci@example.test như trong CI. Thư chỉ được gửi tới Mailpit.
