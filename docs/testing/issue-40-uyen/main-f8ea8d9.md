# Issue #40 · Kiểm A/B/C trên một máy

**30/12/2026 (+07) · Máy Uyên** · Codex thực hiện theo yêu cầu của Uyên trên [main sau #76](https://github.com/ngynneyu/team_19_no_3/commit/f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf) tại `f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf`. Bằng chứng bổ sung cho [kết quả B](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8208792215). Tách riêng các lượt chạy trên cùng SHA. Không đại diện cho xác nhận của ba thành viên hay biên nhận nộp.

## Phạm vi và môi trường

- Windows, PHP 8.6, Node 26, Vue 3.5, Chromium, MariaDB 10.4.32 tạm. Vue http://127.0.0.1:5173/ và API /app/controller/ trên 127.0.0.1. NO40/37 dùng PHP 18351/18352, NO39_T2 dùng 8000/18352, DB test35 cổng 33355. Demo và PHP tài khoản dùng 8000/18000, crm_ci cổng 33356 và Mailpit nội bộ.
- [CI 5/5](https://github.com/ngynneyu/team_19_no_3/actions/runs/52671319372) trên cùng SHA. Các job CRM dùng [MySQL 8.4](https://github.com/ngynneyu/team_19_no_3/blob/f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf/.github/workflows/ci.yml). Docker Desktop trên máy chưa chạy, không ghi là kiểm MySQL tại máy.
- [Hướng dẫn](https://github.com/ngynneyu/team_19_no_3/blob/f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf/docs/testing/issue-40-uyen/t4-3012.md#tái-hiện-và-dọn-dữ-liệu) và [lệnh chạy trên Windows](https://github.com/ngynneyu/team_19_no_3/blob/f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf/docs/testing/issue-40-uyen/no11-2912.md). Các runner verify40.cjs và demo40.cjs là tệp thử tạm ngoài Git. Khi tái hiện từ kho dùng CI và [demo](https://github.com/ngynneyu/team_19_no_3/blob/f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf/docs/testing/issue-40-uyen/DEMO.md).
- Dữ liệu thử riêng, không dùng DB làm việc. Kiểm FK bật và 1 Admin / 4 User / 48 khách / 96 đơn / 48 hoạt động. SQL 3/3 và nâng cấp 031, 040. Đối chiếu [yêu cầu giảng viên](https://github.com/ngynneyu/team_19_no_3/blob/f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf/docs/requirements/lecturer-note.md) với DB1, cột mật khẩu 64/255. Controller đăng ký và reset dùng password_hash, đăng nhập dùng password_verify.
- Kiểm 448 tham chiếu nội bộ, 166 đích kể cả fragment, 129 đường dẫn trong 12 tệp Markdown trên main. Phạm vi gồm README gốc, PROGRESS, database/README, lecturer-note và Markdown trong docs/testing/issue-40-*. Kiểm đường dẫn Git và tiêu đề, không kiểm mọi URL ngoài.

## Đối chiếu kết quả

| Phần | Thao tác và mong đợi | Quan sát |
|---|---|---|
| A · KT-03 | Đăng ký, kích hoạt, quên mật khẩu, Admin reset và dọn tài khoản | 201 → 0/0, 302 → 200 và 1/0, 200 → 1/1, 200 → 1/0. Khóa 2/0, mở 1/0, xóa sạch. Mailpit 2/2. Bốn suite PHP 356/356 assertion. |
| B · KT-04 | Phân trang, lọc, liên hệ trùng, bảo toàn dữ liệu khi sửa, kiểm quyền và xóa | 24 khách chia 10/10/4 hoặc 20/4. Trùng 422, sửa 200, xóa khách chỉ có lịch sử 200, còn đơn hủy 409. |
| C · KT-05 | Tranh chấp khi tạo và sửa | B7 cấp hai mã KH riêng. No13 trả 200/409, DB 60.000 đ, nháp 70.000 đ. Xác nhận lại sau tải mới, hai tab cùng 70.000 đ. |
| A/B/C · KT-06 | Tạo Lead, đơn, sửa số thu, hẹn và xóa | 200.000 đ, thu 50.000 → 75.000 đ, còn 125.000 đ. SQL khớp Vue sau F5. Hủy rồi xóa đơn cuối, giữ ngày chuyển đổi. |
| C · KT-07 | So No6/9/11 trước sửa | MAFull 23 đơn, 22 hợp lệ, doanh thu 2.300.000 đ. MBFull 23 đơn, 22 hợp lệ, doanh thu 1.920.000 đ. |
| Hai quy tắc còn mở | B8 và J+E/J-E | No8 chủ động đổi về Lead xóa converted_at. Hai hoạt động cùng giây dùng ID lớn trước, xóa E khôi phục hẹn A. Đây là hành vi đã đo, chưa có quyết định mới về đặc tả. |

**Gmail thật** · [2/2 thư trên 18cb892](https://github.com/ngynneyu/team_19_no_3/blob/f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf/docs/testing/issue-40-uyen/gmail-3012.txt), đã đối chiếu ảnh riêng. Không gửi lại, không dùng lại mật khẩu tạm. Cây final-api, final-frontend, tests và database không đổi giữa 18cb892 và bản ghép. [No13 kiểm trực tiếp trước ghép](https://github.com/ngynneyu/team_19_no_3/blob/f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf/docs/testing/issue-40-uyen/no13-ui-3012.txt) tách riêng khỏi kiểm tự động trên main.

## Hồ sơ trên main

[Bảng A/B/C và lịch sử review](https://github.com/ngynneyu/team_19_no_3/blob/f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf/docs/testing/issue-40-uyen/t4-3012.md#checklist-abc) · [Lỗi và kiểm lại](https://github.com/ngynneyu/team_19_no_3/blob/f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf/docs/testing/issue-40-uyen/t4-3012.md#lỗi-và-kiểm-lại) · [PROGRESS](https://github.com/ngynneyu/team_19_no_3/blob/f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf/PROGRESS.md) · [SQL](https://github.com/ngynneyu/team_19_no_3/blob/f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf/database/README.md). PROGRESS và bảng cũ ghi trạng thái trước ghép. Các kết quả trên đây thuộc lượt kiểm sau ghép.

## Nhật ký trích từ máy Uyên

```text
PHP lint 50/50, helpers 116 dòng OK, hoạt động 29 + 3 rollback.
node --test --test-forbid-only "tests/**/*.test.js" · 322/322, npm run build exit 0
node tests/verify40.cjs · exit 0
auth_session  11 checks
logout_home  6 checks
customer_edit No8 HTTP/SQL suite passed. Run fixtures cleaned. 0 checks
customer_list  0 checks
forgot_password ALL PASSED: 90 assertions on DB crm_ci 0 checks
register ALL PASSED: 90 assertions on DB crm_ci 0 checks
activate ALL PASSED: 53 assertions on DB crm_ci 0 checks
admin_users ALL PASSED: 123 assertions on DB crm_ci 123 checks
end FK/counts 1	1	4	48	96	48
Removed private instance, sessions and test build
checks chỉ đếm dòng [PASS], số assertion lấy từ ALL PASSED.
node tests/demo40.cjs · exit 0
register.php 200
register.php 201
register pending 0/0, local activation mail 1
activate.php 302
activate.php 200
activate 1/0
forgot_password.php 200
forgot 1/1
Reset 1	0
Khóa 2	0
Mở khóa 1	0
Xóa absent
PASS No1-4 Vue, 2 messages to local Mailpit, FK/counts 1	1	4	48	96	48
Removed private instance, sessions and test build
NO40=1 node tests/no35.cjs · exit 0
SQL OK tests/02_customers.test 3	2	1	3	0
SQL OK tests/03_orders_activities.test PASS	6	1	5	1	15
SQL OK tests/04_integration.test PASS	12	5	14	8
DB1 FK/table counts 1	1	4	48	96	48 status 1/1/0/2, password 64/255, session_version unsigned 0 ×4
DB4 old40 dd2751b → 031 + 040 ×1, edit_version 0 ×96, absent → unsigned NOT NULL DEFAULT 0 ×4, original fields and orders schema equal 1	1	4	48	96	48
10:30:38 PASS MAFull No11 → No9 → No6, SQL/HTTP/Vue 23/22/2300000/50000/2250000
10:30:41 PASS MBFull No11 → No9 → No6, SQL/HTTP/Vue 23/22/1920000/40000/1880000
10:30:42 PASS B8-1 No9 → No8 POST/PUT 200, owner/created/appointment/23 orders/history stable 1	NULL
10:30:44 PASS B8-2 No9 → No8 POST/PUT 200, owner/created/appointment/23 orders/history stable 2	2026-12-30 10:30:43
10:30:45 PASS B8-3 No9 → No8 POST/PUT 200, owner/created/appointment/23 orders/history stable 2	2026-12-30 10:30:43
10:30:51 PASS Edit-tabs No13 #97 200 then 409 order_changed, SQL=60000, offline draft=70000, retry reload 60000, confirm again 200, both F5=70000, B unchanged
10:30:54 PASS Edit-parallel No13 two sessions / PHP workers, note only, SLEEP + FOR UPDATE, 200 + 409 order_changed, SQL winner only, paid=70000
10:30:55 PASS Edit-time updated alone changed, validate 409, SQL unchanged, metadata absent from GET
10:30:57 PASS Edit-ABA A → B → A, identical updated, version +2 including two receipt replays, stale update 409, row unchanged
10:30:57 PASS Edit-preview stale validate 409, draft visible, no save, row unchanged
10:31:00 PASS Edit-missing No11 DELETE 200, reload after 409 → 404, note and 70000 readable, explicit return to No11
10:31:04 PASS Edit-missing-confirmed No11 DELETE 200, reload after 409 → 404, note and 70000 readable, explicit return to No11
10:31:07 PASS P-status Users 3/4 denied 403, User → Admin 403 wrong_role, removed cookie 401/403
10:31:10 PASS P-guest 8 GET + CS POST/DELETE 403 session_required, DB unchanged
10:31:10 PASS P-admin 8 GET + CS POST/DELETE 403 wrong_role, DB unchanged
10:31:11 PASS P-logout 8 GET + CS POST/DELETE 403 session_required, DB unchanged
10:31:12 PASS P-1 KH1 → KH25/order#49/CS#25, wrong customer CS#3 404, selection 422, CSRF 403, DB unchanged
10:31:13 PASS P-25 KH25 → KH1/order#1/CS#1, wrong customer CS#27 404, selection 422, CSRF 403, DB unchanged
10:31:14 PASS B6-page Vue 24…1, 10/10/4 + 20/4
10:31:14 PASS B9-route Missing, invalid, foreign No9/8/CS → No6, logout + F5 + Back → login
10:31:17 PASS B7-contact Missing 422, duplicate phone + email 422 twice, two owners 201 KH00001, leading 0
10:31:21 PASS B7-parallel Two PHP workers, two sessions, SLEEP / FOR UPDATE → 201 KH00002, KH00003
10:31:21 PASS B6-filter types[] + q + created same day Lead=3 Customer=0, No8 duplicate code 422
10:31:28 PASS C-parallel Two POST 200, SLEEP / FOR UPDATE, newest NULL → DELETE restores prior appointment
10:31:28 PASS B6-delete History only → DELETE 200, customer=0 history=0
10:31:30 PASS P-lock Admin delete 409, lock 2/1, unlock 1	1, two old sessions 403/401, fresh 200
10:31:33 PASS J1 No7 201 → No6 name/email/phone/code → No9 U9/KH00001#55 Lead NULL, 0/0
10:31:35 PASS J2 No12 201 143	DH000001	9	2026-12-30 10:31:34 conversion 2026-12-30 10:31:34, No6/9/11 SQL 1/1/200000/50000/150000
10:31:37 PASS J3 No13 422 ×2 (50000/40000), 200 same ID/code/owner/created/conversion, No6/9/11 SQL 1/1/200000/75000/125000
10:31:38 PASS J-cancel BB Hủy → No9, 0 POST
10:31:39 PASS J+A 2026-12-30 10:31:38 POST 200 #55 A 2026-12-26 08:15:11 → 2026-12-28 09:10:21 SQL=Vue+F5 1/200000/75000/125000
10:31:40 PASS J+B 2026-12-30 10:31:39 POST 200 #56 BA 2026-12-27 10:30:17 → 2026-12-30 23:59:59 SQL=Vue+F5 1/200000/75000/125000
10:31:41 PASS J+C 2026-12-30 10:31:40 POST 200 #57 BAC 2026-12-27 10:30:17 → 2026-12-30 23:59:59 SQL=Vue+F5 1/200000/75000/125000
10:31:42 PASS J-C 2026-12-30 10:31:41 DELETE 200 #57 BA 2026-12-27 10:30:17 → 2026-12-30 23:59:59 SQL=Vue+F5 1/200000/75000/125000
10:31:42 PASS J+D 2026-12-30 10:31:42 POST 200 #58 DBA 2026-12-29 16:12:15 → null SQL=Vue+F5 1/200000/75000/125000
10:31:43 PASS J-D 2026-12-30 10:31:43 DELETE 200 #58 BA 2026-12-27 10:30:17 → 2026-12-30 23:59:59 SQL=Vue+F5 1/200000/75000/125000
10:31:44 PASS J-B 2026-12-30 10:31:43 DELETE 200 #56 A 2026-12-26 08:15:11 → 2026-12-28 09:10:21 SQL=Vue+F5 1/200000/75000/125000
10:31:45 PASS J+E 2026-12-30 10:31:44 POST 200 #59 EA 2026-12-26 08:15:11 → 2026-12-30 18:30:22 SQL=Vue+F5 1/200000/75000/125000
10:31:45 PASS J-E 2026-12-30 10:31:45 DELETE 200 #59 A 2026-12-26 08:15:11 → 2026-12-28 09:10:21 SQL=Vue+F5 1/200000/75000/125000
10:31:46 PASS J-A 2026-12-30 10:31:46 DELETE 200 #55 empty null → null SQL=Vue+F5 1/200000/75000/125000
10:31:48 PASS J8a No13 cancel → 1/0/0/0/0, No6 DELETE 409, conversion 2026-12-30 10:31:34
10:31:49 PASS J8b No11 dismiss 0 DELETE, confirm 1 DELETE 200, GET 200 total=0 + notice before Home, SQL=No6/9/11 0/0/0/0/0, conversion 2026-12-30 10:31:34
NO40 74 passed
CLEAN 10:31:50 FK + counts 1	1	4	48	96	48
Removed private instance, sessions and test build
```

## Kiểm riêng No12/13 và No11

NO37=1 NO35_IPV4=1, node tests/no35.cjs · 132/132. Hai phiên đồng thời nhận DH000052 và DH000053. Kiểm tổng giả và biên thu ở ca 80 và 88.

```text
PROCESSLIST at +530ms 177	User sleep	DO SLEEP(1.5)
178	Statistics	SELECT id FROM users WHERE id = ? AND status = 1 FOR UPDATE POST start ms 0 / 165 end [ [ 'DH000052', 1580 ], [ 'DH000053', 3074 ] ]
PASS 61 two workers two sessions same user same fields, 1 paid 0
PASS 80 B sorted choices, fake owner/code/total ignored SQL 52	2026-12-30	<b>No37</b>	2	100000	200000	2	50000	NULL
PASS 88 B validate/update 422 paid_amount x2
PASS 132 No13 lost update response, deleted order, invalid_csrf, refresh 200, identical receipt, SQL count 0
132/132 passed, Chromium 149.0.7827.55
Removed private instance, sessions and test build
```

NO39=1 NO39_T2=1, node tests/no35.cjs · lần đầu T2 5/5, No11 dừng sau ca 52. Khi giả lập 503, tests/no39.cjs dòng 514 hết 6 giây chờ GET session.php. Không coi 52 ca đầu là toàn bộ suite. Chạy lại cùng SHA với bộ quan sát tạm soloObserve.cjs, không thay mã Git, timeout hay assertion. Ghi mốc thời gian theo mili giây cùng tên endpoint, không ghi token.

**Chạy lại** · T2 5/5 và No11 87/87, exit 0. Sau 503 giả lập, session trả 200 rồi GET danh sách trả 200. Chưa xác định nguyên nhân timeout ban đầu. Không kết luận lỗi đã được sửa. Không phát hiện lỗi nghiệp vụ khác trong các ca đã chạy.

```text
  5 passed (17.1s)
OBS 1798602084002 request orders.php
OBS 1798602084009 requestfailed orders.php net::ERR_FAILED
OBS 1798602084015 request session.php
OBS 1798602084045 response session.php 200
OBS 1798602084121 request orders.php
OBS 1798602084160 response orders.php 200
OBS 1798602084162 request session.php
OBS 1798602084482 response session.php 200
PASS 52 offline → session 200 cùng phiên → Thử lại No11 → GET 200 với bộ lọc đã áp dụng
OBS 1798602084587 request orders.php
OBS 1798602084597 response orders.php 503
OBS 1798602084601 request session.php
OBS 1798602084613 response session.php 200
OBS 1798602084687 request orders.php
OBS 1798602084705 response orders.php 200
OBS 1798602084708 request session.php
OBS 1798602084975 response session.php 200
PASS 53 503 → session 200 cùng phiên → Thử lại No11 → GET 200 với bộ lọc đã áp dụng
OBS 1798602085075 request orders.php
OBS 1798602085080 response orders.php 403
OBS 1798602085085 request session.php
OBS 1798602085097 response session.php 200
OBS 1798602085171 request orders.php
OBS 1798602085201 response orders.php 200
OBS 1798602085203 request session.php
OBS 1798602085479 response session.php 200
OBS 1798602085571 request orders.php
OBS 1798602085579 response orders.php 200
OBS 1798602085583 request session.php
OBS 1798602085607 response session.php 200
OBS 1798602085670 request orders.php
OBS 1798602085692 response orders.php 200
OBS 1798602085695 request session.php
OBS 1798602085968 response session.php 200
OBS 1798602086061 request orders.php
OBS 1798602086066 response orders.php 200
OBS 1798602086072 request session.php
OBS 1798602086101 response session.php 200
OBS 1798602086170 request orders.php
OBS 1798602086187 response orders.php 200
OBS 1798602086189 request session.php
OBS 1798602086475 response session.php 200
PASS 56 thiếu totals → session 200 cùng phiên → Thử lại No11 → GET 200 với bộ lọc đã áp dụng
PASS 87 No6/11 dùng chung kiểm tra ID xóa → 6 lỗi 422 đúng thông báo, SQL không đổi
87/87 passed, Chromium 149.0.7827.55
Removed private instance, sessions and test build
```

**Giới hạn** · Không chạy lại Gmail, không kiểm đăng nhập bằng mật khẩu tạm, không có demo nhiều người hay kiểm độc lập trên ba máy. Chưa nộp bài. Kết quả một máy không thay cho review chéo.
