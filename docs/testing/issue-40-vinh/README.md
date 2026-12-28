# Nghiệm thu T4 trên máy Vinh

**Việc** [CV-T4-13 · #40](https://github.com/ngynneyu/team_19_no_3/issues/40) · **Người chạy** Vinh (B) · **Ngày** 28/12/2026 (+07).

**SHA nghiệm thu** [`974a72fba6fb1a7ce3fbaf0f5be0edc0ca09657d`](https://github.com/ngynneyu/team_19_no_3/commit/974a72fba6fb1a7ce3fbaf0f5be0edc0ca09657d) từ clone sạch, theo SHA đề xuất trong issue. Đây là kết quả trên máy Vinh. Hưng tổng hợp ba máy và chốt nộp T4. [CI main 5/5](https://github.com/ngynneyu/team_19_no_3/actions/runs/52218029672)

[Log đối chiếu đã rút gọn](results.txt) · [Ảnh No9 và lịch sử](no9-care.png) · [Ảnh đối soát No11](no11-money.png) · [Kịch bản demo của Vinh và Uyên](../issue-40-uyen/DEMO.md)

## Phần B · No6–9 trên bản ghép

| Mã việc | Thao tác và dữ liệu | Mong đợi và thực tế trên Vue, HTTP và SQL |
|---|---|---|
| [CV-T4-05 · No7 / PR #59](https://github.com/ngynneyu/team_19_no_3/pull/59) | Thêm Lead từ Vue, xác nhận, sửa lại. Thử bỏ cả ba liên hệ. Gửi cùng email chữ hoa/thường và số điện thoại có dấu cách, chấm, gạch ngang. Hai User cùng dùng mã và liên hệ đã chuẩn hóa. | Lỗi thiếu và trùng liên hệ trả `422` đúng trường trong cùng User. Hai chủ khác nhau đều tạo được. SQL lưu email chữ thường, số 10 chữ số còn số 0 đầu. `B7-contact`, `J1`. |
| KT-05 · No7 | Hai phiên của cùng User trên hai PHP worker cùng bấm lưu khi để trống mã. | Hai HTTP `201`, mã `KH00002` và `KH00003`. SQL xác nhận hai khóa khác nhau, có chờ khóa dòng giữa hai kết nối. `B7-parallel`. |
| [CV-T4-06 · No8 / PR #62](https://github.com/ngynneyu/team_19_no_3/pull/62) | Từ No9 mở sửa đúng khách. Thử dùng mã đã có trong cùng chủ, xác nhận rồi lưu. Lượt PHP riêng đổi Khách hàng có đơn về Lead, đổi lại Khách hàng và lưu thêm lần nữa. | Mã trùng trả `422`. POST xác nhận giữ SQL nguyên, PUT thành công. Lượt Vue giữ chủ, ngày tạo, hẹn, lịch sử và 23 đơn. Lượt PHP ghi `có mốc → NULL → mốc mới → giữ nguyên`. `B8-1/2/3`, `B6-filter`, `customer_edit_test.php`. |
| [CV-T4-07 · No6 / PR #67](https://github.com/ngynneyu/team_19_no_3/pull/67) | Hai User seed có cùng `KH00001`. Đổi 10/20, kết hợp loại, từ khóa, ngày tạo và hẹn. Tìm khách mẫu `Lead T4` qua tên, mã, đoạn email `ead@exam` và đoạn số `045612`. | Đúng chủ và ID giảm dần. Trang 10 dòng có 10/10/4, trang 20 dòng có 20/4. Mỗi từ khóa của khách mẫu trả đúng một khách. Bộ lọc kết hợp cho 3 Lead, 0 Khách hàng. `B6-page`, `B6-filter`, `J1` và hồi quy [#27](https://github.com/ngynneyu/team_19_no_3/pull/27). |
| KT-04 · Xóa | Thử Admin xóa User có khách; thử xóa khách chỉ còn một đơn hủy; thử khách chỉ có lịch sử chăm sóc. | Hai ca bị ràng buộc trả `409`, giữ dữ liệu. Khách chỉ có lịch sử trả `200`, SQL khách và lịch sử cùng về 0. `P-lock`, `J8a`, `B6-delete`. |
| [CV-T4-08 · No9 / PR #69](https://github.com/ngynneyu/team_19_no_3/pull/69) | Vào từ No6 và No11, sang No8/12/13 rồi quay lại, thử reload, xem khách rỗng và khách có đơn/chăm sóc. | Đúng ID và liên kết. Khách rỗng có thông báo theo khối. Khách có đơn hiển thị 6 thẻ, bảng giữ đơn hủy. Ghi chú HTML hiện dạng văn bản. `B9-route`, `J1–J8b`, `MA69/MB69`. |
| KT-01/02 · Phiên và quyền | Guest, Admin sai vai trò, logout, khóa/mở khóa, hai User trùng mã và đổi ID khi kiểm đọc/ghi. | `403 session_required` hoặc `wrong_role` đúng ngữ cảnh. ID khác chủ xử lý như không tồn tại, SQL trước/sau giống nhau. Sau khi được mở khóa, hai phiên cũ vẫn bị từ chối; đăng nhập mới thành công. `P-guest/admin/logout`, `P-1/25`, `P-lock`. |
| Client API chung | Kiểm cookie, CSRF, mã hóa từ khóa, lỗi theo trường và phản hồi bất thường. | **32/32** khi chạy riêng [api.test.js](../../../final-frontend/tests/api.test.js), nằm trong 320 ca Vue. Giữ mã HTTP và lỗi theo trường, phân biệt phản hồi sai định dạng với ngắt luồng sau header, truyền lại `AbortError`. Cùng hostname ở lượt Vue/HTTP. |

### KT-05 · Kết quả theo máy

- **Vinh · `974a72f`.** `B7-parallel` tạo đồng thời hai khách. `Edit-tabs` và `Edit-parallel` kiểm hai phiên sửa cùng một đơn. `J2/J3` kiểm đơn thu một phần 50.000 đ, sửa thành 75.000 đ, hai đầu vào không hợp lệ và số tiền sau lưu. [Log tạo khách và sửa cùng đơn](results.txt#L51-L69) · [Log J2/J3](results.txt#L75-L77)
- **Uyên · No12/13 trên `6475721`.** Hai phiên tạo hai đơn nhận mã `DH000052` và `DH000053` ở ca 61. Các ca 9 và 80 gửi thành tiền do client tự đặt, PHP tính lại 200.000 đ từ số lượng và đơn giá, SQL khớp. Với tổng 200.000 đ, ca 43–48 trả `422` cho số thu để trống, 0, số lẻ, bằng tổng hoặc vượt tổng, và ca tổng bằng 0. [Hai đơn đồng thời](../issue-40-uyen/regression.txt#L189-L191) · [Tính lại thành tiền](../issue-40-uyen/regression.txt#L135-L138) · [Tính lại khi sửa](../issue-40-uyen/regression.txt#L207-L211) · [Biên thu một phần](../issue-40-uyen/regression.txt#L171-L176)
- **Uyên · bản sửa No13 `99cb368`.** Lượt NO40 đạt **74/74** trên máy Uyên. Lượt máy Vinh ở SHA nền `974a72f` đạt **69/69**. [Log bản sửa No13 ở PR #74](https://github.com/ngynneyu/team_19_no_3/blob/99cb3680d2ceb0855ba6c9208ac4b683f8436af4/docs/testing/issue-40-uyen/review-2812.txt)

## Kiểm chéo phần A · No1–4

| Việc của Hưng | Luồng đã chạy trên máy Vinh | Kết quả |
|---|---|---|
| [#28 · No3 / PR #57](https://github.com/ngynneyu/team_19_no_3/pull/57) | Xác nhận, Sửa lại, lưu đăng ký; lỗi gửi và rollback. | **90/90** kiểm tra PHP. Lỗi gửi trả `502`, dọn tài khoản và ảnh thử. |
| [#29 · No4 / PR #66](https://github.com/ngynneyu/team_19_no_3/pull/66) | Link kích hoạt đúng mốc, hết hạn, dùng lại, hai request và lỗi lúc ghi. | **53/53** kiểm tra PHP. Chỉ một lần thành công, ba cột đổi đúng và ca lỗi giữ DB. |
| [#30 · No1 quên mật khẩu / PR #58](https://github.com/ngynneyu/team_19_no_3/pull/58) | Kiểm email hợp lệ, thông báo chung, giới hạn 5 lần trong 10 phút và không ghi thêm ở lần thứ sáu. | **90/90** kiểm tra PHP. Trước ngưỡng gửi được, vượt ngưỡng `429`, thử phiên khác tách riêng. |
| [#31 · No2 / PR #70](https://github.com/ngynneyu/team_19_no_3/pull/70) | Lọc, phân trang, sai vai trò, khóa/mở/xóa, reset đã có cờ và lỗi thư. So DB trước/sau và theo hai worker đồng thời. | **123/123** kiểm tra PHP. Lỗi mail giữ hash và cờ. Mailpit nhận thư reset qua HTTP và chỉ một thư ở ca đồng thời. Avatar được xử lý riêng theo ràng buộc xóa. |

**Lượt Vue + MySQL + Mailpit đạt 4/4 mốc.** Đăng ký qua form và quay lại sửa trước khi lưu. Mở liên kết trong thư để kích hoạt, F5 báo liên kết đã dùng, tải lại Home giữ đúng phiên. Gửi yêu cầu quên mật khẩu qua form, đối chiếu cờ và thời điểm trong SQL. Trên trang quản lý, hủy xác nhận reset giữ nguyên cờ. Xác nhận lại gửi đúng một thư reset, đăng nhập bằng mật khẩu cũ trả `401`, dùng mật khẩu mới trả `200` và cờ về `0`. [Log A1–A4](results.txt)

## Demo với Uyên · KT-06 và phần No11 của KT-07

Kịch bản ghi vai trò khi demo chung. Vinh đã chạy lại các bước trên máy mình tại SHA trên.

1. **Tiền trước sửa.** Vinh thêm Lead, tìm một phần email hoặc số điện thoại rồi mở No9. Uyên tạo đơn 2 × 100.000 thu 50.000 và một đơn hủy cùng ngày. No6 có 1 đơn hợp lệ và doanh thu 200.000. No9 và No11 giữ cả hai dòng, tổng doanh thu/đã thu/còn nợ là **200.000 / 50.000 / 150.000 đ**. Lọc chỉ đơn hủy giữ một dòng và ba tổng bằng 0. [Ảnh No11](no11-money.png)
2. **Tách chủ, tách phân trang.** Dữ liệu A sau khi thêm 21 đơn có 23 dòng, 22 đơn hợp lệ, tổng **2.300.000 / 50.000 / 2.250.000 đ**; đổi 10/20 giữ tổng. B có mã khách giống A và số liệu riêng. Đã đối chiếu tập đơn, số tiền và No6/9/11 bằng [SQL độc lập](../issue-40-uyen/reconcile.sql).
3. **Chăm sóc sau sửa đơn.** Tạo đơn hợp lệ cho Lead để chuyển đổi. Sửa đã thu lên 75.000, còn nợ 125.000. Ghi hai lần chăm sóc A/B, hẹn B vào cuối hôm nay. Thêm lần C lùi ngày giữ B. Thêm lần mới nhất D không hẹn làm trống hẹn, xóa D khôi phục B; xóa B khôi phục A. No6 tô đỏ và lọc đúng hẹn đến hạn. Hủy rồi xóa đơn giữ loại và mốc chuyển đổi. [Ảnh sáu thẻ và ba lần chăm sóc](no9-care.png)
4. **No13 sau PR #73.** Hai tab xác nhận trên cùng bản gốc. Tab đầu lưu `200`; tab còn lại `409 order_changed`, giữ nháp. Tải bản mới nhất rồi xác nhận lại mới ghi được. Kết quả qua F5 khớp SQL, User kia giữ nguyên. Ghi bổ sung cho Hưng khi chốt phần C.

## Môi trường và cách tái hiện

- Windows, PHP 8.6.0, Node.js 26.14.0, Vue 3.5.47, Vite 8.4.1, Chrome 159.0.8154.113 và Playwright 1.66.1. Clone sạch từ lịch sử local của repo rồi checkout tách rời đúng SHA. Chạy từ gốc checkout bằng CLI.
- Lượt NO40 dùng MariaDB 10.4.32, FK bật, DB `test35` trên cổng 33355, PHP cổng 18351/18352, Vue `http://127.0.0.1:18173/`. Dùng `NO40=1` với `node tests/no35.cjs`. Bản sao runner đổi riêng cổng Vue và allowlist của PHP thử vì cổng 5173 đang có dịch vụ. Chrome chạy headless. Runner đối chiếu datadir, schema, cổng và FK trên CLI và cả hai PHP trước khi ghi.
- Lượt PHP tích hợp dùng MySQL 8.4.13 trong container riêng, schema `crm_ci` và Mailpit 1.35.1 chỉ bind loopback. API CLI/HTTP cùng dấu `crm_test_marker` và `test_db_marker`. PHP chạy trên bản sao cấu hình với cổng 8000/18040. Đã kiểm dữ liệu mốc 1 Admin, 4 User, 48 khách, 96 đơn, 48 lịch sử trước và sau. Fixture bị dọn theo đúng ID/tài khoản mẫu, FK luôn bằng 1.
- SQL chạy theo thứ tự **01 → 02 → test 02 → 03 → test 03 → test 04**, đạt **3/3** tệp kiểm tra. Lượt NO40 chạy thêm nâng cấp từ SQL của #4 bằng `031_session_version.sql`, xác nhận giữ nguyên mọi cột và giá trị cũ.
- Lint PHP **50/50** tệp. `php tests/php/helpers.php` **116/116**, `customer_activity.php` **29/29**, `customer_activity_model.php` **3/3**. Trong `final-frontend`, `npm ci`, `node --test --test-forbid-only "tests/**/*.test.js"` **320/320**, `npm run build` đạt.
- PHP tích hợp đạt `auth_session` **11/11**, `logout_home` **6/6**, `customer_list` **34/34**, `customer_edit` **46/46**. Bốn suite A tổng **356/356**. Chạy các tệp `final-api/tests/*_test.php` tương ứng từ CLI của bản sao với `CRM_RUN_DB_TESTS=1`, marker DB và URL test. `auth_session` và `logout_home` dùng cổng 8000. Bộ NO40 đạt **69/69**, gồm B, KT-06 và phần No11 của KT-07. Các chỉ số thuộc các bộ khác nhau và không cộng với số mốc NO40.
- Playwright `t2/t2.spec.js` đạt **5/5** với Vue thử tại cổng 18174 và PHP tại cổng 8000. Đã chạy Home Admin, hai User trùng mã, giữ lọc khi đổi trang và mở No9 từ No6/No11.
- Khi tái hiện, checkout đúng `974a72f` và dùng [thứ tự import](../../../database/README.md), [cấu hình suite PHP với DB cô lập và Mailpit](../../../tests/ci/run.sh) cùng [lệnh chạy NO40 trên Windows](../issue-40-uyen/README.md#tái-hiện-trên-windows). Ở phần hướng dẫn của Uyên, bắt đầu với các lệnh kiểm phiên bản và cài phụ thuộc trên `974a72f`. Runner và mã No13 đã có sẵn ở SHA này.

## Tình trạng bàn giao

- Qua các ca đã chạy, không ghi nhận lỗi chặn nghiệm thu phần Vinh. Ca No8 chủ động đưa khách có đơn về Lead được kiểm theo #33. Lượt phối hợp với Uyên dùng kịch bản demo chung và đối soát độc lập đã dẫn ở trên.
- Hưng phụ trách bằng chứng gửi hai thư tới hộp thư ngoài và chạy No13 hai tab trên máy Hưng. Kết quả trên máy Vinh dùng Mailpit với SMTP nội bộ. Lượt diễn tập KT-06 trên máy Vinh đã có log và ảnh để dùng khi demo chung.
- Uyên kiểm biên bản phần Vinh. Hưng tổng hợp checklist A/B/C và xác nhận của cả ba trước khi nhóm chốt nộp T4 tại repo này. [Phân công và điều kiện đóng #40](https://github.com/ngynneyu/team_19_no_3/issues/40)
