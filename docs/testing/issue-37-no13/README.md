# No13 · CV-T4-11 · C-BB-04

## Đối chiếu trước triển khai

Theo thứ tự checkbox [#37](https://github.com/ngynneyu/team_19_no_3/issues/37), [đặc tả](../../requirements/No3_quan_ly_khach_hang_crm.md#no13user-đơn-hàng--sửa) và [phân công](../../requirements/assigne_list.md). Không có bình luận bổ sung khi kiểm tra. Dùng khách của đơn theo mục khởi tạo, bỏ qua gợi ý tạo mới từ No9. Quy tắc sinh DH chỉ áp dụng khi thêm. HTML minh họa. Lỗi cú pháp tiền thuộc trường, so sánh với tổng thuộc đầu form sau khi từng trường hợp lệ.

| Mục | Căn cứ và nơi xử lý | Ca cần đối chiếu |
|---|---|---|
| 1 | Khởi tạo, App, OrderList, order-edit | A mở ID, D sai chủ, C xóa giữa chừng |
| 2 | 1.1 OrderForm, OrderModel, order_input | B khách, ngày, tên, ghi chú |
| 3 | 1.1–1.2 OrderForm, order_input | B biên số, trần, tổng giả |
| 4 | 1.1–1.2 OrderForm, order_input | B bốn trạng thái, giảm tổng |
| 5 | UPDATE mục 8 OrderModel | C Lead, mốc cũ, rollback |
| 6 | UPDATE mục 1–7 OrderModel | A bất biến, C đổi khách, hủy |
| 7 | Ba bước OrderCreate, order-edit | A sửa lại, gửi lặp, B POST sai |
| 8 | Quyền, session, order-edit, OrderModel | D hai chủ, CSRF |
| Test 1 | KT-05 | A SQL trước sau và B biên |
| Test 2 | Thanh toán | B 50.000 / 50.000 |
| Test 3 | Chuyển đổi | C lỗi ghi, đổi khách và xóa |
| Test 4 | KT-02 | D phiên, vai trò và giả chủ |
| Test 5 | Vue và API chung | E tải, mạng, F5, phiên, mobile |
| Hồ sơ 1 | api.js, PR | Contract, URL, JSON |
| Hồ sơ 2 | tests/no35.cjs và No13 | CLI, datadir ngẫu nhiên, dọn sau chạy |
| Hồ sơ 3 | CI, PHP, Node | Lệnh và kết quả theo phiên bản |
| Hồ sơ 4 | Biên bản #40 | Ảnh, HTTP/SQL và môi trường |
| Hồ sơ 5 | PROGRESS, PR | Chờ duyệt, CI, Hưng review và merge |

## Kiểm thử lại sau #66 · 26/12/2026

[Bản sửa 836e411](https://github.com/ngynneyu/team_19_no_3/commit/836e41140a367afcbe19ca01495ee8559c1324f2) · **Ca 132 · Mất phản hồi sau khi lưu**. Playwright cho PHP ghi đơn rồi ngắt phản hồi, kiểm tra SQL, xóa đơn thử và gửi lại với CSRF cũ. Máy chủ trả 403 `invalid_csrf`, làm mới biểu mẫu trả 200 và lần gửi tiếp theo trả đúng biên nhận ban đầu. Số dòng của đơn vẫn bằng 0. Ca 109 kiểm tra biểu mẫu chưa lưu vẫn trả 404 nếu đơn đã mất. Đổi chéo mã biểu mẫu tạo và sửa bị từ chối với 409.

No12 và No13 dùng chung `order-form.php` để mở biểu mẫu, làm mới CSRF, kiểm tra xác nhận và trả biên nhận. Mỗi luồng giữ riêng tối đa 20 biểu mẫu trong phiên. Biên nhận sửa đơn chỉ dùng được khi mã biểu mẫu, chủ và ID đơn khớp. Gửi lại phải khớp cả dữ liệu đã xác nhận.

[Bản sửa e1ebe7c](https://github.com/ngynneyu/team_19_no_3/commit/e1ebe7cce9e473363b4fa860f67f5f4ebe45e789) · Đã xử lý [góp ý 1, 3 và 5 của Hưng](https://github.com/ngynneyu/team_19_no_3/pull/64#pullrequestreview-6513648908).

- Mục 1, ca 109 · ID sai trả 404 kèm `no-store`. Sau khi lưu, chuyển đơn rồi xóa khách cũ hoặc xóa đơn. Gửi lại cùng biểu mẫu và dữ liệu trong phiên trả biên nhận 200, không ghi lại. Đổi số lượng, khách hoặc dùng biểu mẫu cho đơn khác trả 409. CSRF sai trả 403. Lần lưu đầu khi đơn đã mất vẫn trả 404.
- Mục 3, ca 110–111 · No12 và No13 cắt khoảng trắng Unicode hai đầu, giữ khoảng trắng giữa, lưu đúng giới hạn 200 và 1.000 ký tự. Chuỗi số vượt miền số nguyên PHP trả 422 tại `errors.paid_amount`. Số nguyên hợp lệ nhưng ngoài khoảng thu một phần vẫn báo ở `errors.form`.
- Mục 5, ca 130–131 · API sửa và tạo đơn trả 403 `wrong_role` trước thông báo Admin đến muộn. Tab hiện tại vẫn ở màn đăng nhập, phiên Admin ở tab khác còn hiệu lực và dữ liệu đơn không đổi.

[Bản sửa 230782e](https://github.com/ngynneyu/team_19_no_3/commit/230782ea51412e36ffc2df70eaf6715117ee0672) lấy tên từ tài khoản hiện tại khi hiển thị thông báo đồng bộ. Mở đơn 42, đồng bộ sang User B, đổi tên thành Bình trong cùng phiên và quay lại tab. Trên 1988209, thông báo vẫn ghi User B. Sau khi sửa, thông báo ghi Bình và form vẫn mở đúng đơn. Hai ca đổi tên và avatar trên No12 và No13 xác nhận giữ nguyên bản nháp. Chạy riêng trong final-frontend bằng `node --test --test-name-pattern="No13 cập nhật tên trên" tests/session-avatar.test.js`.

Bản sửa [a0c14e2](https://github.com/ngynneyu/team_19_no_3/commit/a0c14e26308f08448e8987692671129a3a04897a) xóa thông báo của phiên trước khi vào trang kích hoạt. Trong [test Vue](../../../final-frontend/tests/session-avatar.test.js), mở đơn 42, đồng bộ sang User B, mở trang kích hoạt, đổi sang User C ở tab khác rồi quay lại. Trên bd6c847, thông báo vẫn ghi User B. Sau khi sửa, phiên là User C, form mở đúng ID 42 và không còn tên User B. Chạy riêng trong thư mục final-frontend bằng `node --test --test-name-pattern="No4 quay lại orders/edit sau khi đổi" tests/session-avatar.test.js`.

[Log hồi quy, HTTP và SQL](activation-return.txt) ghi nhận 132/132 ca Chromium trên MariaDB tạm, gồm No12 79/79 và No13 53/53. Cộng 238/238 test Node và 101/101 ca PHP, tổng đạt 471/471. Kiểm tra cú pháp 43/43 tệp PHP, npm ci và build đều đạt. Ảnh và bảng chi tiết bên dưới thuộc lần chạy trước.

## Kết quả kiểm thử trước khi ghép #66 · 26/12/2026

**Issue** [#37](https://github.com/ngynneyu/team_19_no_3/issues/37) · Uyên · Hưng (@thqhpla15) review [PR #64](https://github.com/ngynneyu/team_19_no_3/pull/64).

**Base** `316caad1a21124e1d3c675d6a09f1f49451a843f` trên main, gồm #65 và #67. **Commit đã kiểm thử** [c48c384](https://github.com/ngynneyu/team_19_no_3/commit/c48c3848bb8e625b5091d8e0c63ecce93e27d8fe) trên nhánh `feature/37-edit-order`. Đã giữ xử lý đồng bộ phiên của No6, No12 và No13 khi ghép main. Xem SHA mới nhất, bản ghép thử và kết quả CRM CI trong [PR #64](https://github.com/ngynneyu/team_19_no_3/pull/64).

Windows, PHP 8.6.0 PDO MySQL, MariaDB 10.4.32, Node 26.14.0, npm 11.21.3, Vue 3.5.47, Chromium 151.0.7922.34. Dữ liệu giả. [Log HTTP/SQL](http-sql.txt) đánh số theo lần chạy cuối. [Kết quả SELECT](sql.txt) lấy từ hai truy vấn JOIN trước và sau khi sửa. [Ảnh kết quả SQL](08-sql.png) chụp tệp này trong Chromium.

| Ca #37 | Dữ liệu và bước | Mong đợi | Thực tế | Kết quả và minh chứng |
|---|---|---|---|---|
| 1 · A/B | No7 tạo Lead 52, No12 tạo đơn hủy, mở mã từ No11. Đổi ngày, sản phẩm, SL, giá, ghi chú. Gửi mã DH999999, chủ 2 và tổng 7. Đổi khách ở ca 97. | Giữ một đơn, ID, mã, chủ và ngày tạo. Bỏ qua giá trị giả. Kiểm từng biên cả khi POST cuối. | ID 106, DH000056, chủ 1, tạo 16:24:18. 3 × 120.000 = 360.000. Tổng giả bị bỏ qua. Trống, ngày mai, ngày sai, số lẻ, độ dài và ngoài biên trả 422. 200/1.000 ký tự và 999.999.999.999 hợp lệ. | PASS 74–93, 97 · [Danh sách trước](00-list-before.png), [Form DB](01-form.png), [Vượt trần](03-limit.png), [Danh sách sau](06-list.png) |
| 2 · B | 2 × 100.000 đã thu 50.000, giảm còn 1 × 50.000. Thử tổng 0, số thu 0, bằng hoặc lớn hơn tổng. Đổi 2 → 3 → 2, lưu đủ, hủy, chưa thu. | Báo lỗi trên form sau kiểm tra từng trường. Xóa tiền ẩn, tính lại tiền đủ. | 422, giữ giá trị. Ô hiện lại trống. SQL trạng thái 3 lưu 50.000, 4 và 1 lưu 0. | PASS 76, 80–95 · [Lỗi giữ nháp](02-partial.png) |
| 3 · C | Bỏ hủy, hủy lại, đổi sang Lead 53. Trigger BEFORE UPDATE báo lỗi trên khách đích, sau đó bỏ trigger và thử lại. Xóa khách hoặc đơn sau validate. | Chuyển một lần, rollback cả hai khi lỗi. Khách mất trả 422, đơn mất trả 404. | Khách 52 giữ 16:24:20. HTTP 500 giữ nguyên đơn và khách 53 loại 1, NULL. Gửi lại chuyển khách 53 lúc 16:24:25. Xóa trả 422 và 404, không tạo lại. | PASS 78, 94–98, 109 · [SQL](08-sql.png) |
| 4 · D | Hai User cùng KH00001 và DH000049. Đổi ID, user_id, biểu mẫu, CSRF. Thử GET/POST thiếu phiên, logout, khóa, Admin. | Không đọc ghi chéo. 403 đúng lý do. | 404 như ID không tồn tại, sai form 409. B sửa được đơn B, đơn A giữ nguyên. 403 session_required, wrong_role, invalid_csrf. | PASS 99–106 · [HTTP/SQL](http-sql.txt) |
| 5 · A/E | Sửa lại, bấm lưu hai lần, bỏ phản hồi sau commit, gửi với CSRF cũ, thử lại. Mất mạng, F5, đổi ID, giữ phản hồi A khi tab B đăng nhập. | Chưa ghi khi xác nhận, không ghi lặp, không lộ nháp. | Xác nhận chỉ đọc, SQL chưa đổi. Làm mới CSRF theo form ban đầu, nhận lại biên nhận. F5 tải DB, B về No11. 375px không tràn. | PASS 77–79, 94–95, 107–108 · [Xác nhận](04-preview.png), [Hoàn tất](05-success.png) |
| 5 · F5 | Ngắt request session.php hoặc trả HTTP 500 trên URL sửa. | Giữ URL, ẩn đơn khi chưa xác minh phiên. | Nút Thử lại mở đúng DH000049 mà không cần đăng nhập lại. | PASS 112–113 · [Lỗi kiểm tra phiên](09-session-retry.png) |
| 5 · Phản hồi HTML | No12 nhận HTML 403/409/422 khi xác nhận và đăng ký. No13 nhận HTML 403/404/409/422 khi xác nhận, làm mới CSRF và cập nhật. | Giữ dữ liệu, báo lỗi, cho gửi lại. | Không về đăng nhập, không ghi sớm. Giữ cả bước xác nhận và nháp. Gửi lại thành công, đơn đã xóa thật trả JSON 404 và về No11. | PASS 71, 114–116, 118 · [404 giữ nháp](10-draft-retry.png), [422 báo lỗi](11-html-422.png), [403 khi làm mới CSRF](12-html-403-refresh.png), [409 giữ xác nhận](13-html-409-preview.png) |
| 5 · Back | Mở ID đã xóa từ đơn hợp lệ hoặc xóa đơn trước khi làm mới CSRF. Bấm Back từ No11. | Bỏ qua ID lỗi. | Cả hai lần đều trở về DH000049 sau một lần Back. | [PASS 118–120](http-sql.txt#L118-L120) |
| 5 · Đổi phiên | Hai User cùng tên và ảnh trống. Đăng nhập qua API để đổi cookie mà không phát sự kiện storage. Quay lại tab No13, rồi thử No12. | Cùng phiên giữ nháp, khác phiên bỏ nháp cũ. | No13 về danh sách của B. No12 nạp khách của A, tên sản phẩm trống. | [PASS 121–122](http-sql.txt#L121-L122) · [Kiểm thử Vue](../../../final-frontend/tests/session-avatar.test.js) |
| 5 · Kiểm tra lại phiên | Mở No12 và No13, nhập nháp, đổi tên và avatar, lấy lại tiêu điểm. Mô phỏng mất kết nối, thử lại cùng phiên. Sau đó đăng nhập B qua API, giữ yêu cầu kiểm tra phiên rồi mô phỏng mất kết nối và HTTP 500. | Ẩn dữ liệu khi chưa xác minh. Cùng phiên giữ nháp. Khác phiên bỏ nháp. | Tên mới hiển thị, nội dung nháp giữ nguyên. Trong lúc chờ và khi lỗi, DOM không có header hay trường nhập. Thử lại sau đổi phiên chỉ thấy khách của B ở No12 và danh sách của B ở No13. Hai đơn trùng mã giữ nguyên trong SQL. | [PASS 123–126](http-sql.txt#L123-L126) · [Thử lại khi chưa xác nhận được phiên](14-session-check-failed.png) |
| 5 · Back khi lỗi phiên | Từ No11 mở No12 hoặc No13 bằng A, nhập nháp, đăng nhập B qua API. Trả HTTP 500 khi lấy lại tiêu điểm và khi bấm Back. Sau đó thử lại và mở đơn của B. | Ẩn thông tin A và chờ xác minh trước khi tải No11. | Không có header, form hay bảng và không gửi yêu cầu lấy đơn khi lỗi. Thử lại hiện tên B và danh sách B. Mở đúng đơn của B ngay, không còn nút thử lại. SQL không đổi. | [PASS 127–128](http-sql.txt#L127-L128) · [Màn hình sau Back](15-back-session-retry.png) · [Kiểm tra riêng trên desktop sau khi phục hồi, Test User 2](16-back-recovered.png) |
| 4 · Admin và đồng bộ muộn | Đổi sang Admin sau khi kiểm tra phiên lỗi 500 rồi Back về No13. Ở ca riêng, đổi sang Admin trước khi bấm Xác nhận, đợi API trả 403 wrong_role và màn hình đăng nhập xuất hiện rồi phát sự kiện storage từ tab khác. | Giữ tab No13 ở màn hình đăng nhập. Phiên Admin vẫn hoạt động. | GET session.php vẫn trả Admin. Không hiện Home Admin, thanh tài khoản hay ô sản phẩm. Hai đơn trùng mã không thay đổi. | [PASS 129–130](http-sql.txt#L129-L130) · [Sau thông báo muộn](17-admin-late-sync.png) |
| 5 · Mobile | Tải lại DH000049 sau khi cập nhật. Đo khung ngoài ở 320, 360, 390, 430 và 375px. | Hai lề bằng nhau, dữ liệu từ DB. | Mỗi lề 16px. Bảo trì mở rộng, 2 × 100.000, thu 50.000. | PASS 117 · [Mobile 375px](07-mobile.png) |

Mục 2 và 4 · Ca 3, 74–77, 80, 110–111 đạt. No12 và No13 hiển thị “Thành tiền tối đa 999.999.999.999 đồng.” dưới tổng khi nhập. Lỗi vượt trần giữ nguyên. PHP trim tên và ghi chú trước khi đo độ dài. Xác nhận hiển thị giá trị đã chuẩn hóa, Sửa lại giữ nguyên bản nháp. SQL xác nhận tên 200 ký tự giữ hai dấu cách giữa A và B, ghi chú trắng lưu NULL và ghi chú 1.000 ký tự được giữ đủ.

Kiểm tra bổ sung bằng Chromium trên MariaDB tạm, ngoài tổng bên dưới. Mở đơn của A, nhập nháp. Ở tab thứ hai, mô phỏng QuotaExceededError khi ghi khóa đồng bộ localStorage và đăng nhập B có cùng tên, ảnh trống và cùng phút đăng nhập. Khi quay lại tab đầu, lần kiểm tra phiên trả 500 và lần tiếp theo mất mạng. Cả hai lần đều ẩn nháp và hiện nút thử lại. Sau khi xác minh thành công, URL về #orders. Tải lại vẫn ở danh sách của B. Từ Home mở ID không tồn tại rồi bấm Back một lần cũng về đúng #home.

Lần chạy đầu phát hiện số tiền cũ khi quay về trạng thái 2. Đã sửa OrderForm và chạy lại toàn bộ. Form của đơn hợp lệ luôn có ít nhất khách đang liên kết nhờ FK. ID thiếu, trùng tham số trên Vue, không tồn tại hoặc khác chủ quay về No11.

## Bàn giao No9 và API

Vinh dùng liên kết `#orders/edit?id=${order.id}` từ dòng đơn của No9, giống liên kết mã đơn No11. Không truyền mã khách hoặc chủ. Ví dụ chạy thử [Vue](http://127.0.0.1:5173/#orders/edit?id=106) và [API](http://127.0.0.1:18351/app/controller/order-edit.php?id=106). Máy chủ tạm đã dừng sau kiểm thử. Khi chạy dev mặc định API dùng cổng 8000, cùng hostname với Vue.

- GET với id trả order, customers xếp theo name, id, form_id và csrf_token. GET thêm form_id để kiểm tra lại phiên và lấy CSRF khi cần.
- POST cùng URL, cookie phiên và X-CSRF-Token. Gửi action validate trước, sau đó update cùng form và dữ liệu. PHP kiểm lại bằng order_input ở cả hai bước. Không nhận tổng, mã hoặc chủ từ client. Không có trường duy nhất mới cần kiểm trùng.
- Trong transaction, khóa User đang hoạt động rồi khách đích theo thứ tự No12, đọc lại đơn theo chủ với FOR UPDATE. UPDATE và chuyển Lead dùng cùng PDO. Biên nhận trong phiên chỉ trả lại khi trùng form, đơn và dữ liệu đã chuẩn hóa. Biểu mẫu hết hạn hoặc bị loại khỏi 20 lượt gần nhất trả 409. F5 mở lại từ DB.

Ví dụ POST và phản hồi đã ẩn thông tin phiên

```json
{"action":"update","form_id":"<ẩn>","customer_id":52,"order_date":"2026-12-25","product_name":"Bảo trì mở rộng","quantity":3,"unit_price":120000,"payment_status":3,"paid_amount":"","note":"Đã nghiệm thu"}
```
```json
{"success":true,"code":200,"message":"Bạn đã cập nhật thành công đơn hàng.","data":{"id":106,"order_code":"DH000056"},"errors":{}}
```
```json
{"success":false,"code":422,"message":"Vui lòng kiểm tra dữ liệu.","data":null,"errors":{"form":"Thành tiền vượt quá giới hạn cho phép."}}
```

## Chạy lại từ thư mục gốc

Cần Playwright và Chromium đã cài cho Node, MariaDB Windows với mysql_install_db.exe, mysqld.exe, mysql.exe trong MARIADB_BIN (mặc định D:/xampp/mysql/bin). Nếu Playwright nằm ngoài dự án, đặt NODE_PATH trỏ đến node_modules chứa Playwright.

```powershell
Get-ChildItem final-api,tests/php -Recurse -Filter *.php | ForEach-Object { php -l $_.FullName }
php tests/php/helpers.php
php tests/php/customer_activity.php
php tests/php/customer_activity_model.php
Push-Location final-frontend
npm ci
node --test --test-forbid-only "tests/**/*.test.js"
npm run build
Pop-Location
$env:NO35_IPV4 = '1'
$env:NO37 = '1'
$env:NO37_SHOTS = Join-Path $env:TEMP ([guid]::NewGuid().ToString())
node tests/no35.cjs
git diff --check
```

[Runner No12](../../../tests/no35.cjs) gọi [No13](../../../tests/no37.cjs) khi NO37=1. CLI tạo datadir ngẫu nhiên riêng cổng 33355. Trước khi nạp fixture, so sánh @@datadir và DATABASE() với cả hai PHP 18351, 18352 qua marker ở bản sao tạm. Vue build cổng 5173 cũng đối chiếu dấu riêng. FK bật. finally dừng tiến trình của lần chạy và dọn thư mục tạm kể cả khi lỗi. Ảnh chỉ ghi khi đặt NO37_SHOTS. Chromium ẩn thanh cuộn gốc trong chế độ chụp để tránh cắt ảnh ở cạnh phải. Runner so sánh chiều rộng thực trong PNG với chiều rộng viewport, không thay đổi CSS.

| Bộ local | Đạt / tổng |
|---|---|
| Browser + API + MariaDB | 130/130 gồm No12 78/78 (1–73, 110, 122–124, 127) và No13 52/52 (74–109, 111–121, 125–126, 128–130) |
| Node | 216/216, không bỏ qua |
| PHP helpers, activity, activity model | 63/63, 29/29, 3/3 |
| PHP lint | 38/38 tệp |
| npm ci, build, git diff --check | Đạt |

Tổng 441/441 mục local (130 trình duyệt và API, 216 Node, 95 PHP), chưa cộng lint và build. Năm test Vue mới kiểm tra Admin khi tải lại, lấy lại tiêu điểm, nhận sự kiện storage, bấm Back và nhận 403 trước sự kiện storage. Ca cuối cũng xác nhận một phiên User mới vẫn được đồng bộ. Bốn test Vue về Back trên No12 và No13 thất bại trên ca3235d và đạt sau khi sửa. Các ca bao gồm kiểm tra phiên còn chờ, phản hồi cũ về trễ, mất mạng, HTTP 500 và thử lại. Sáu test Vue trước đó thất bại trên b6ae8f6 và đạt sau khi sửa. Mỗi màn hình có ba ca kiểm tra đổi tên và avatar, mất kết nối rồi thử lại khác phiên, HTTP 500 rồi thử lại cùng phiên. Hai test Vue trước đó cố định cùng tên, vai trò, ảnh và giờ đăng nhập đến phút. Khi tab lấy lại tiêu điểm, Vue giữ nguyên form nếu cùng phiên và tạo lại form nếu mã phiên thay đổi. Xem [hợp đồng API](../../design/api-t2.md) về trường công khai `session_marker` của User. Bốn test Node kiểm tra từng mã 403/404/409/422 với HTML, mất kết nối khi đọc nội dung, JSON lệch mã và JSON đúng mã. Chỉ xử lý lỗi nghiệp vụ khi kind là http và code khớp status. Các ca trình duyệt mở rộng trong nhóm 71 và 114–116 giữ nguyên số thứ tự. Playwright mô phỏng lỗi mạng và HTTP, sau đó gửi lại đến PHP và đối chiếu MariaDB thật trên môi trường tạm. Ảnh mobile lấy từ đơn đã lưu. Chuỗi kiểm thử HTML vẫn dùng riêng ở ca 107.

CRM CI chạy riêng 5 job sau khi ghép main. Ngoài Vue và PHP, workflow kiểm SQL, tích hợp PHP và E2E T2 trên MySQL 8.4. Bộ No12/No13 ở trên dùng MariaDB local. Xem [workflow](../../../.github/workflows/ci.yml) và [lệnh chạy](../../../tests/ci/run.sh).

**Chưa nghiệm thu chung T4.** [PR #64](https://github.com/ngynneyu/team_19_no_3/pull/64) chờ Hưng review. GitHub tự đóng #37 khi PR được ghép vào main.
