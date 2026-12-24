# Review và kiểm thử độc lập No8 — PR #62

Ngày 24/12/2026, Uyên review [PR #62](https://github.com/ngynneyu/team_19_no_3/pull/62), đối chiếu [issue #33](https://github.com/ngynneyu/team_19_no_3/issues/33), đặc tả No7/No8, phân công, hợp đồng API và quy định nhóm. Không phát hiện lỗi chặn merge.

- SHA đã kiểm: `85332af47e3f6737861cc1afe614580ac67a9605`.
- Base: `14da964e6de680ef9ac2b986d8e76b0d0c5110a6`.
- [Review APPROVED](https://github.com/ngynneyu/team_19_no_3/pull/62#pullrequestreview-6489810430).
- Đã merge vào `main`: [`67d0039`](https://github.com/ngynneyu/team_19_no_3/commit/67d00395d07964b75e2bbfd9116176759dbfec3f). Issue #33 được đóng qua `Closes #33`.

## Môi trường và phạm vi

Windows; PHP 8.6.0; Node.js 26.14.0; Vue 3.5.47; Google Chrome 159.0.8154.113 cài thật, chạy có giao diện; MySQL 8.4.11 trong container thử riêng. Kết quả này bổ sung cho [biên bản của tác giả](issue-33-no8.md), được chạy độc lập.

DB `pr62_test` trên `127.0.0.1:33662`, nạp SQL 01–03 với FK bật. CLI và PHP server xác minh cùng marker trước khi suite ghi DB. Không dùng DB `final_course`. Suite tự dọn dữ liệu riêng của lượt chạy; fixture trình duyệt nằm hoàn toàn trong DB thử được giữ trong container đã dừng.

Vue build với `VITE_API_BASE_URL=/app/controller/`; Vue và PHP cùng origin thử `http://127.0.0.1:18062`. Chỉ bản sao thử của `db.php` đổi DB/cổng và `api.php` thêm origin này. Hash các file PHP còn lại khớp hoàn toàn với SHA đã review. Không sửa mã nghiệp vụ của PR để làm test đạt.

## Kết quả

| Kiểm tra | Thực tế |
|---|---|
| PHP lint `final-api` và `tests/php` | 31/31 tệp đạt |
| `php tests/php/helpers.php` | 39/39 ca đạt |
| `php tests/php/customer_activity.php` | 29 ca đạt |
| `php tests/php/customer_activity_model.php` | 3 ca rollback đạt |
| `npm ci` | Thành công |
| `node --test --test-forbid-only "tests/**/*.test.js"` | 179/179 test đạt |
| `npm run build` | Thành công |
| `php final-api/tests/customer_edit_test.php` | 46/46 kiểm tra HTTP/SQL đạt |
| Chrome → Vue → PHP → MySQL | 11/11 kịch bản đạt |
| CRM CI trên SHA cuối | Cả hai job success |

Suite HTTP/SQL chạy từ CLI trong bản sao thử với `CRM_RUN_DB_TESTS=1`, `CRM_TEST_DB_MARKER` khớp DB thử và `CRM_TEST_BASE_URL=http://127.0.0.1:18062/app/controller`. Kết quả bao gồm quyền sở hữu, phiên/vai trò/CSRF, nạp đủ trường, validation hai bước, chuẩn hóa/trùng, đổi ID, gửi lặp, chuyển phân loại, giữ quan hệ và trùng/xóa bản ghi giữa xác nhận với lưu.

## Các kịch bản Chrome

Các request nghiệp vụ dùng API và DB thật. Playwright chỉ gây lỗi mạng/trì hoãn ở các ca tương ứng; không thay JSON phản hồi bằng dữ liệu giả.

1. Mở Sửa từ No6 và No9, nạp đúng đủ 7 trường của khách đang đăng nhập.
2. Xóa mã báo lỗi tại ô; xác nhận chỉ đọc; Sửa lại giữ nháp; SQL chưa đổi ở bước xác nhận.
3. Xóa toàn bộ liên hệ báo lỗi phía trên form, SQL giữ nguyên.
4. Chuẩn hóa email/điện thoại; bấm lưu nhanh hai lần; số khách giữ nguyên, quan hệ và trường ngoài form được bảo toàn.
5. F5 đọc ghi chú đã lưu; viewport 390×844 không tràn ngang.
6. Khách có đơn chuyển về Lead rồi thành Khách hàng: `converted_at` về NULL rồi nhận mốc mới; sửa tiếp không đổi loại giữ mốc. Đơn/lịch sử, chủ, ngày tạo và hẹn chăm sóc giữ nguyên.
7. GET lỗi mạng hiển thị lỗi và nút thử mở lại; thử lại nạp form thành công.
8. POST lỗi mạng giữ bản nháp; SQL chưa ghi; xác nhận lại thành công.
9. Chặn phản hồi PUT sau khi MySQL commit: Vue giữ bước xác nhận; bấm lưu lại nhận biên nhận; snapshot SQL sau retry giống hệt sau commit đầu tiên.
10. Giữ GET cũ của User A, tab khác logout/login User B: bỏ phản hồi cũ, về No6, mở đúng khách B dù cùng mã. SQL của B nguyên vẹn trước ca hồi quy No7.
11. Hồi quy No7: mã rỗng tự sinh `KHxxxxx`, xác nhận chưa thêm dòng, lưu thêm đúng một khách.

## Trích kết quả HTTP/SQL

```text
Same test DB marker verified via CLI and HTTP           OK
Confirm note-only, before SQL row unchanged             OK
Repeated PUT returns same receipt, SQL/count unchanged  OK
Retry of saved form leaves a newer edit intact          OK
Customer with order can become Lead                     OK
SQL confirms Lead, converted_at NULL                     OK
Lead to Customer with Facebook as sole contact          OK
Repeated Customer classification preserves timestamp   OK
Owner, created, next contact, order/activity unchanged  OK
PUT rechecks duplicate after confirmation               422, SQL unchanged
PUT after delete                                        404, no recreated row
After logout / lock                                     403 session_required

customer_type / converted_at:
2 / 2026-01-04 09:00:00 -> 1 / NULL -> 2 / 2026-12-24 02:07:31
created: 2026-01-03 08:00:00; next_contact_at: 2026-12-01 10:00:00
orders: 1; customer_activities: 1; child rows identical

No8 HTTP/SQL suite passed. Run fixtures cleaned.
CHROME 11/11 PASS
```

Đã xác minh lại head/base và CI trước khi approve/merge. Kết luận áp dụng cho SHA đã kiểm ở trên; không bao gồm toàn bộ nghiệm thu T4 hoặc luồng xóa khách ngoài phạm vi No8.
