# Kế hoạch kiểm thử CRM

## GitHub Actions trên PR

Unit test của Vue nằm trong `final-frontend/tests/`. Playwright và lockfile kiểm thử nằm ở `tests/`. Cài riêng bằng `npm ci --prefix final-frontend` và `npm ci --prefix tests` từ gốc repo. [Cấu hình Playwright](../../tests/playwright.config.js) khởi động Vite trong thư mục Vue. [Cấu hình T4](../../tests/t4/config.js) dùng lại cấu hình này và chọn các file trong `tests/t4/specs/`.

Uyên (`ngynneyu`) phụ trách [workflow CRM CI](../../.github/workflows/ci.yml). Khi mở, sửa mô tả hoặc tiêu đề, mở lại, chuyển sang trạng thái sẵn sàng review hoặc đẩy commit mới lên PR đích `main`, xem kết quả trong **Checks**. Workflow cũng chạy khi push vào `main` và có thể chạy thủ công. Lượt mới hủy lượt cũ của cùng PR.

| Job | Phạm vi | Cách thêm test để CI tự nhận |
|---|---|---|
| Vue / API client and build | Cài từ lockfile, kiểm API client, phiên và avatar, build Vue | `final-frontend/tests/**/*.test.js` với Node Test Runner |
| PHP / syntax, helpers and HTTP | Lint PHP, chạy helper, kiểm OPTIONS 204 và GET 422 | `tests/php/**/*_test.php` chạy độc lập bằng CLI, không cần DB |
| CRM / database | Nạp 01 → 02 → test 02 → 03 → test 03 → test 04, đối chiếu kết quả chuẩn T2 | `database/tests/**/*.test.sql` bổ sung chạy sau test 04, dùng SIGNAL khi sai và hoàn tác dữ liệu thử |
| CRM / integration | Kiểm SMTP nội bộ, chạy PHP trên DB mẫu, kiểm đăng nhập, phân quyền, phiên và logout | `final-api/tests/**/*_test.php` tự kiểm DB thử và trả mã thoát khác 0 khi thất bại |
| CRM / e2e | Chromium mở Vue, đăng nhập Admin và hai User, tải lại, tìm khách và đơn cùng mã, đối chiếu ID theo chủ và logout | Thêm Playwright vào `tests/t2/**/*.spec.js` và ghi tên vào [danh sách T2](../../tests/t2/required.json) |
| CRM / t4 | Kiểm bộ chọn, nạp cả 12 bộ, chạy thử hạ tầng và chạy các issue đã bật | [Cách bật test và hợp đồng dự kiến](t4.md) |

CI đọc [báo cáo TAP](../../tests/ci/check-tap.mjs) của Vue và nhóm kiểm tra CI. Vue cần ít nhất 25 ca đạt, nhóm kiểm tra CI cần ít nhất 24 ca đạt. Cả hai nhóm đều chặn `skip`, `todo`, ca bị hủy và báo cáo thiếu kết quả. PHP cần đủ 12 kết quả helper, 11 bước kiểm tra xác thực và 6 bước kiểm tra Home, logout. Playwright kiểm tra cả tên ca lẫn kết quả thực chạy theo [quy tắc hồi quy T2 và T4](t4.md#kiểm-tra-hồi-quy-và-giao-diện).

Bốn job CRM chạy độc lập trên MySQL 8.4 riêng. [Script CI](../../tests/ci/run.sh) chỉ dùng schema trống `crm_ci` trên cổng 13306 và cấu hình bản sao tạm của PHP. Không trỏ vào DB ứng dụng. Với test PHP có ghi dữ liệu, chặn gọi qua HTTP, kiểm `CRM_RUN_DB_TESTS=1` và cùng `CRM_TEST_DB_MARKER` ở CLI và server trước khi ghi, dọn đúng dữ liệu đã tạo trong `finally`. Xem [test phiên T2](../../final-api/tests/auth_session_test.php).

Mailpit nhận thư thử tại `127.0.0.1:1025`, API tại `http://127.0.0.1:8025`. CI chỉ kiểm đường gửi và nhận nội bộ. Khi làm #28 và #31, dùng `SMTP_HOST`, `SMTP_PORT` và `MAILPIT_URL` trong môi trường thử, lọc thư theo người nhận của từng ca. Minh chứng nhận hai thư thật và xử lý lỗi gửi vẫn cần nghiệm thu riêng theo [#40](https://github.com/ngynneyu/team_19_no_3/issues/40).

## Nghiệm thu nghiệp vụ

Xem [biên bản T2](../README.md#nghiệm-thu-t2) và [sổ kiểm thử KT-01 đến KT-09](../../PROGRESS.md#9-sổ-kiểm-thử). Các ca T4/T5 bên dưới là yêu cầu nghiệm thu. Mỗi PR ghi bước kiểm tra, dữ liệu, kết quả mong đợi/thực tế và lỗi còn lại. Chỉ cập nhật hoàn thành sau khi chạy và review.

## Phân công kiểm thử T4

Xem [bảng T4](../../PROGRESS.md#t4--03012027) để tra hạn và phụ thuộc. Dùng mẫu trong [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) để ghi kết quả theo SHA của PR.

| Phạm vi | Phụ trách | Issue và ca cần đối chiếu |
|---|---|---|
| Tài khoản | Hưng | [#28](https://github.com/ngynneyu/team_19_no_3/issues/28), [#29](https://github.com/ngynneyu/team_19_no_3/issues/29), [#30](https://github.com/ngynneyu/team_19_no_3/issues/30), [#31](https://github.com/ngynneyu/team_19_no_3/issues/31) · KT-01 đến KT-03, khóa giữa phiên, hai thư thật, lỗi gửi và reset mật khẩu |
| Khách hàng | Vinh | [#32](https://github.com/ngynneyu/team_19_no_3/issues/32), [#33](https://github.com/ngynneyu/team_19_no_3/issues/33), [#36](https://github.com/ngynneyu/team_19_no_3/issues/36), [#38](https://github.com/ngynneyu/team_19_no_3/issues/38) · KT-02, KT-04 đến KT-06, liên hệ, mã trùng, ràng buộc xóa và các thẻ No9 |
| Chăm sóc và đơn | Uyên | [#34](https://github.com/ngynneyu/team_19_no_3/issues/34), [#35](https://github.com/ngynneyu/team_19_no_3/issues/35), [#37](https://github.com/ngynneyu/team_19_no_3/issues/37), [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) · KT-02, KT-05 đến KT-07, hẹn mới nhất, chuyển Lead và tổng qua nhiều trang |
| 03/01/2027 | Hưng cùng nhóm | [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) Chạy lại T2 và T4, tổng hợp lỗi, bằng chứng và checklist A/B/C |

## Các trường hợp cần kiểm tra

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

## Phân công kiểm thử T5

Xem [bảng T5](../../PROGRESS.md#t5--10012027) để tra hạn và phụ thuộc.

| Phạm vi | Phụ trách | Issue và ca cần đối chiếu |
|---|---|---|
| Hồ sơ | Hưng | [#46](https://github.com/ngynneyu/team_19_no_3/issues/46) · KT-01 đến KT-03, đổi ảnh, mật khẩu và phiên đăng nhập |
| Báo cáo và Home | Uyên, Hưng ghép Home | [#47](https://github.com/ngynneyu/team_19_no_3/issues/47), [#48](https://github.com/ngynneyu/team_19_no_3/issues/48) · KT-02, KT-06 đến KT-08, tháng trống, nợ hiện tại và hẹn theo giờ Việt Nam |
| 08/01/2027 | Vinh cùng nhóm, Uyên | [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) KT-01 đến KT-08 và [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) [đối chiếu SQL cho hai user](../../PROGRESS.md#ví-dụ-đối-soát-tiền) |
| 09–10/01/2027 | Vinh, sau đó Hưng cùng nhóm | [#51](https://github.com/ngynneyu/team_19_no_3/issues/51) KT-09 trên ba máy, rồi [#52](https://github.com/ngynneyu/team_19_no_3/issues/52) chốt hồ sơ trên SHA cuối |

Sau [#49](https://github.com/ngynneyu/team_19_no_3/issues/49), nếu ghép [NC](../../PROGRESS.md#nc-tùy-chọn-tại-t5), chạy lại các luồng bị ảnh hưởng. Kiểm batch [#41](https://github.com/ngynneyu/team_19_no_3/issues/41), xuất [#42](https://github.com/ngynneyu/team_19_no_3/issues/42) trước nhập [#43](https://github.com/ngynneyu/team_19_no_3/issues/43), popup [#44](https://github.com/ngynneyu/team_19_no_3/issues/44) và biểu đồ [#45](https://github.com/ngynneyu/team_19_no_3/issues/45) theo kết quả SQL [#50](https://github.com/ngynneyu/team_19_no_3/issues/50). Ghi trạng thái từng mục trong [#52](https://github.com/ngynneyu/team_19_no_3/issues/52).
