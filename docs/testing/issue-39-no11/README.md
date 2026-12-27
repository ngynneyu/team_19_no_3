# No11 · Lọc, tính tổng và xóa đơn hàng

**[PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72) · Bàn giao [#40](https://github.com/ngynneyu/team_19_no_3/issues/40)** · Refs #39 · CV-T4-12 · C-BB-02

**27/12/2026, giờ Việt Nam** · Uyên (C) phụ trách. Codex chạy kiểm thử tự động local cho Uyên. Chờ [Hưng](https://github.com/thqhpla15) review. Nhánh `feature/39-order-search` dựa trên [`21b6074b46aea43a561dcc7fc03c3fff94e10d38`](https://github.com/ngynneyu/team_19_no_3/commit/21b6074b46aea43a561dcc7fc03c3fff94e10d38). Kết quả bên dưới áp dụng cho mã nguồn trong cùng commit với biên bản này. Xem SHA và kết quả CI tại [PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72).

Đã đọc [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) và #40, cả hai chưa có bình luận khi kiểm tra. “Blocked by” của #39 gồm đúng #35, #37, #38. Cả ba đã đóng và có trên main qua [#61](https://github.com/ngynneyu/team_19_no_3/pull/61), [#64](https://github.com/ngynneyu/team_19_no_3/pull/64), [#69](https://github.com/ngynneyu/team_19_no_3/pull/69). Nhãn `blocked` còn trên #39. Giữ nguyên nhãn và dòng cũ của #37 trong sổ nhóm.

## Cách mở và phạm vi

Windows, PHP 8.6.0 (PDO MySQL, native prepares), MariaDB 10.4.32/InnoDB, Node 26.14.0, npm 11.21.3, Vue 3.5.47, Vite 8.4.1. Playwright 1.66.1, Chromium 156.0.8078.4 cho các bộ No11–13. T2 dùng Chromium headless theo lockfile.

Trong lượt T2 + No11, đăng nhập User tại [Vue](http://127.0.0.1:5173/), chọn **Đơn hàng** từ Home/menu hoặc mở [/#orders](http://127.0.0.1:5173/#orders). [/orders.html](http://127.0.0.1:5173/orders.html) chuyển về cùng route. [API](http://127.0.0.1:8000/app/controller/orders.php) dùng cùng hostname. T2 và No11 dùng API cổng 8000. No12/13 dùng `http://127.0.0.1:18351/app/controller/`. Cả hai lượt chạy worker thứ hai ở 18352. Các URL tạm chỉ hoạt động khi bộ thử đang chạy.

- Giữ tìm kiếm của [T2](../../design/api-t2.md) và trường `customer_id` đã ghép cho No9. Theo [No11](../../requirements/No3_quan_ly_khach_hang_crm.md#no11user-đơn-hàng--tìm-kiếm), T4 thêm lọc, tổng toàn tập, phân trang và xóa. Vì có phân trang, `total` có thể lớn hơn `items.length`. Giữ nguyên schema, seed, CORS, helper giảng viên và cơ chế biên nhận No12–13. No12–13 dùng chung kiểm tra tên sản phẩm khi tạo và sửa đơn.
- Bấm tên khách (rê chuột xem mã) mở `#customer?id=<customer_id>`. Bấm mã đơn hoặc Sửa mở `#orders/edit?id=<id>`. Tạo đơn hàng mở `#orders/new`. Tìm và Bỏ lọc về trang 1. Đổi cỡ trang cũng về 1, dùng bộ lọc đã áp dụng như khi chuyển trang, tải lại sau xóa hay thử lại GET. Vào lại màn hình hoặc F5 khởi tạo trang đầu.
- Dùng `api.searchOrders` và `api.deleteOrder` qua `request` với cookie, `signal` và `csrfToken`. App ẩn dữ liệu trong khi xác minh lại phiên, so `session_marker`, tách component bằng `sessionVersion`, hủy yêu cầu khi rời màn hình. Khi vào No11 từ Home hoặc Khách hàng, Vue chỉ gọi `orders.php` sau khi xác minh phiên thành công. Nếu kiểm tra phiên thất bại, ẩn cả header và danh sách cho tới khi thử lại. Khi tìm kiếm hoặc chuyển trang, Vue đối chiếu `data.session_marker` với phiên trên header. Nếu hai mã hợp lệ nhưng khác nhau, bỏ phản hồi, xác minh lại một lần và mở trang 1 với bộ lọc trống. Nếu vẫn khác, ẩn dữ liệu và hiện “Thử lại”. DELETE nhận 409 do đổi phiên cũng đi theo luồng này và không tự gửi lại lệnh xóa.
- Sau khi nhận trang đơn hợp lệ có mã phiên khớp với giao diện, Vue gọi thêm `GET session.php` trước khi hiển thị. Nếu phiên đã đổi trong lúc chờ phản hồi, Vue bỏ trang cũ và tải trang 1 của chủ mới với bộ lọc trống. Nếu không xác minh được, ẩn thông tin tài khoản và bảng cho tới khi thử lại. Nếu không lấy được mã CSRF, Vue ẩn bảng và xác minh lại phiên trước khi cho thao tác tiếp. Không gửi DELETE khi mã thiếu, rỗng hoặc chỉ gồm khoảng trắng. Không tự động xóa khi thử lại.
- Nếu đọc danh sách thất bại, Vue ẩn thông tin tài khoản, bộ lọc và thông báo xóa trong lúc xác minh lại phiên. Nếu mất kết nối khi kiểm tra phiên sau GET, Vue giữ truy vấn cho tới khi xác minh được phiên. Nếu cả GET danh sách và lần kiểm tra phiên sau đó cùng mất kết nối, chỉ cần bấm “Thử lại” một lần khi có mạng. Vue xác minh phiên trước. Nếu vẫn cùng phiên, Vue tải lại đúng trang một lần với bộ lọc đã áp dụng, kể cả khi có bộ lọc nháp. Nếu phiên đổi, Vue bỏ truy vấn và thông báo cũ rồi mở trang 1 với bộ lọc trống. Không tự lặp GET khi lỗi tiếp diễn và không gửi lại DELETE.
- Vue xóa email hoặc Login ID và mật khẩu sau khi đăng nhập thành công và khi chuyển về màn hình đăng nhập do hết phiên hoặc sai vai trò. Nếu No11 phát hiện phiên Admin khi quay lại tab, chỉ tab đó trở về màn hình đăng nhập. Phiên Admin trên máy chủ vẫn còn.

### Tên sản phẩm và ID xóa · 27/12/2026

Ở `7658f30`, No12 nhận tên chỉ gồm BOM + tab + BOM và tạo đơn (HTTP 201). No11 nhận 10 dòng nhưng ẩn cả trang cùng ba tổng, kể cả khi thử lại. Test PHP và Vue mới đã tái hiện lỗi trước khi sửa.

- [No12/13](../../../final-api/app/controller/order-input.php) loại BOM ở hai đầu tên cùng khoảng trắng và NUL trước khi kiểm tra bắt buộc và độ dài. Tên chỉ gồm các ký tự trên trả 422 theo trường `product_name`. Tên 200 ký tự sau chuẩn hóa vẫn hợp lệ. Giữ khoảng trắng giữa tên và cách xử lý ghi chú.
- [No11](../../../final-frontend/src/components/OrderList.vue) hiển thị “Chưa có tên sản phẩm” cho chuỗi cũ chỉ có khoảng trắng hoặc BOM. Liên kết sửa vẫn trỏ đến đúng đơn. Vue tiếp tục từ chối tên sai kiểu.
- [No6 và No11](../../../final-api/app/controller/delete-input.php) dùng chung kiểm tra ID xóa. Mỗi API giữ thông báo riêng cho lỗi 422. Các bước kiểm tra phiên, CSRF, chủ dữ liệu và xử lý 404 giữ nguyên.

### Tên khách hàng và phiên · 27/12/2026

Trên `90fadf4`, No8 nhận tên khách chỉ có ký tự vô hình `U+FEFF`. GET đơn trả 200 và 10 dòng, nhưng Vue bỏ cả trang cùng ba tổng dù đã bấm Thử lại. Test PHP và Vue mới đều tái hiện lỗi trước khi sửa.

- No7/8 bỏ khoảng trắng và BOM ở hai đầu tên trước khi kiểm tra. Nếu tên trống, PHP trả 422 theo trường `name`. Với tên cũ trống sau khi cắt khoảng trắng, No11 dùng mã khách trong liên kết No9 và xác nhận xóa. Không ghi đè dữ liệu cũ.
- No11 dùng chung hàm chờ xác minh phiên trong luồng xóa. Các ca đổi phiên, dừng thao tác và thử lại vẫn kiểm tra số lần gửi DELETE. Bộ lọc nhận mã trạng thái dạng chuỗi, dòng đơn nhận số. Cả hai đối chiếu với `paymentStatusLabels`.
- Ca 82 mở mới ứng dụng sau ca 81 để nhận phiên User. Lần đầu chỉ đổi hash nên tab vẫn ở màn hình đăng nhập cục bộ sau khi chuyển sang Admin. Chạy lại từ đầu sau khi tách hai ca.

## Hợp đồng HTTP

[Controller](../../../final-api/app/controller/orders.php) xác thực User đang hoạt động trước khi đọc bộ lọc hoặc body. [Model](../../../final-api/app/model/order.php) lấy chủ duy nhất từ phiên. [Client](../../../final-frontend/src/services/api.js) gửi bộ lọc và phân trang qua query. Các trường trong `data` thuộc phản hồi.

| GET orders.php | Quy ước cuối |
|---|---|
| `customer`, `product` | Chuỗi UTF-8 tối đa 100 ký tự mỗi ô, bỏ khoảng trắng Unicode hai đầu, trống thì bỏ qua. Tìm chứa (mã hoặc tên khách) AND sản phẩm. Escape `!`, `%`, `_`. |
| `payment_status[]` | Danh sách phẳng. 1 chưa thanh toán, 2 một phần, 3 đã thanh toán, 4 đã hủy. Kiểm mọi phần tử, bỏ trùng, IN nhiều giá trị. Không chọn lấy tất cả. Bàn giao #48 dùng `api.searchOrders({ payment_status: [1, 2] })` tương đương `payment_status[]=1&payment_status[]=2`. Chưa thêm Home hay route lọc sẵn. |
| `order_date_from`, `order_date_to` | Ngày thật `Y-m-d`, so với `orders.order_date` gồm cả hai đầu. Cho trống, một đầu, bằng nhau và tương lai. Khoảng ngược báo `order_date_to`. |
| `page`, `per_page` | Trang 1–1.000.000, 10 hoặc 20 dòng, mặc định 1 và 10. Trang vượt cuối về trang cuối, rỗng về 1. Dùng giới hạn helper dù No6 có biên khác. |
| `data` | `items`, `total`, `page`, `per_page`, `totals`, `session_marker`. Mỗi dòng có `id`, `order_code`, `customer_id`, `customer_code`, `customer_name`, `order_date`, `product_name`, `quantity`, `unit_price`, `total_amount`, `payment_status`, `paid_amount`. |
| `data.session_marker` | Chuỗi công khai gồm 32 ký tự hex, khớp với mã phiên trên giao diện và mã từ `GET session.php` ngay sau khi nhận danh sách. Mã thiếu hoặc sai định dạng ở một trong hai API thì dừng và hiện “Thử lại”. Hai mã hợp lệ nhưng khác nhau thì tự xác minh lại tối đa một lần. |
| `data.totals` | Ba chuỗi số nguyên đồng `revenue`, `paid`, `outstanding` trên toàn bộ kết quả. Khi thiếu tổng, Vue ẩn bảng và cho thử lại. |

Các nhóm lọc nối bằng AND. Hai SELECT dùng cùng JOIN theo khách và chủ, điều kiện và tham số trong một giao dịch REPEATABLE READ. Tổng bằng DECIMAL trước phân trang. Chỉ lấy các dòng yêu cầu, ngày đặt giảm rồi ID giảm, LIMIT/OFFSET bind số nguyên. Số dòng gồm đơn hủy. Doanh thu loại hủy, đã thu cộng mọi `paid_amount` (hủy bằng 0 theo CHECK), còn phải thu là hiệu. API gửi chuỗi đồng, Vue định dạng qua BigInt.

Ví dụ đã chạy với seed User 1, `GET orders.php?customer=KH00001&product=Tr%C3%A0` trả 200 với ID 2. Tìm `product=DH000001` không khớp. Phản hồi rỗng và lỗi ngày dưới đây giữ đủ năm trường.

```json
{"success":true,"code":200,"message":"OK","data":{"session_marker":"<đã ẩn>","items":[],"total":0,"page":1,"per_page":10,"totals":{"revenue":"0","paid":"0","outstanding":"0"}},"errors":{}}
```

```json
{"success":false,"code":422,"message":"Vui lòng kiểm tra bộ lọc.","data":null,"errors":{"order_date_from":"Ngày đặt không hợp lệ."}}
```

**DELETE orders.php** chỉ sau khi xác nhận “Bạn có chắc chắn muốn xóa đơn hàng DH000012 – Thử Đơn Á?”. Lấy `GET csrf.php`, gửi `X-CSRF-Token` (đã lược giá trị), `Content-Type: application/json` và `{"id":108,"session_marker":"<đã ẩn>"}`. Vue gửi mã phiên đã dùng để tải bảng. Khi CSRF hợp lệ nhưng mã phiên khác, API trả 409 `session_changed` trước khi xóa. Các client cũ chỉ gửi `id` vẫn được kiểm tra CSRF và chủ sở hữu theo phiên. ID dương đến 2.147.483.647, chấp nhận số nguyên hoặc chuỗi chữ số chuẩn như No6. Xóa thật theo ID và chủ, không cập nhật khách hay lịch sử. Hai lần gọi với cùng ID trên tập 14 cho kết quả sau.

```json
{"success":true,"code":200,"message":"Đã xóa đơn hàng.","data":null,"errors":{}}
```

```json
{"success":false,"code":404,"message":"Không tìm thấy đơn hàng.","data":null,"errors":{}}
```

ID lỗi trả 422 `errors.id`. Sai phương thức trả 405. Helper giữ 400/413/415 cho lỗi body. 403 mang `errors.reason` là `session_required`, `wrong_role` hoặc `invalid_csrf`. Hai lý do đầu xóa dữ liệu và về đăng nhập. GET trả HTTP 403 với JSON đúng cấu trúc sẽ về đăng nhập dù trường `code` khác 403. Nếu thiếu `errors.reason` hoặc có lý do lạ, dùng thông báo chung. HTML 403, lỗi mạng và phản hồi sai cấu trúc khi đọc danh sách cho phép thử lại. DELETE sai CSRF trả 403 `invalid_csrf` trước bước so mã phiên. Vue ẩn dữ liệu trong lúc xác minh. Cùng phiên thì giữ bộ lọc và yêu cầu xác nhận lại. Đổi phiên thì mở trang 1 của tài khoản mới. Nếu mất mạng, bảng vẫn ẩn và chỉ thử lại bước xác minh. Nếu 404 hoặc chưa xác nhận được kết quả xóa, đối chiếu bằng GET. Không phát lại DELETE khi thử lại.

## Minh chứng theo mẫu #40

Số ca là thứ tự `PASS` của [bộ thử No11](../../../tests/no39.cjs) với [bước kiểm tra DB](../../../tests/no35.cjs). Mỗi bộ bốn số dưới đây ghi **số dòng / doanh thu / đã thu / còn phải thu**, tính bằng đồng. Cột thực tế ghi kết quả đã so sánh, không dùng số liệu biên bản T2 để thay cho lần chạy này.

### KT-02

| Ca | Dữ liệu và bước thực hiện | Mong đợi | Thực tế trên Vue, HTTP và DB | Kết quả và minh chứng |
|---|---|---|---|---|
| 1–2 | Tạo DB riêng, xác minh CLI và 2 PHP, nạp seed | Cùng dấu, trống, FK bật | Cùng datadir ngẫu nhiên, test35. Admin/User/khách/đơn/lịch sử = 1/4/48/96/48 | Đạt · [Khởi tạo](../../../tests/no35.cjs) |
| 6–7, 12–13 | Hai chủ cùng KH00001 và DH000001. Tìm Cà phê rồi Trà | ID 1/49 và 2/50 | Vue hiển thị đúng link. GET 200 và SQL trả 1, 49 cho Cà phê và 2, 50 cho Trà | Đạt · [Seed](../../../tests/no39.cjs#L115-L151) |
| 15–16 | Sau logout và khách chưa đăng nhập, GET với trang sai và DELETE ID sai | Xác thực trước xử lý tham số | Cả hai trả 403 `session_required`, bảng đơn giữ nguyên | Đạt · [HTTP](../../../tests/no39.cjs#L153-L171) |
| 17 | Admin gọi GET và DELETE | 403 `wrong_role` | Hai phản hồi đúng lý do, dữ liệu không đổi | Đạt · [HTTP](../../../tests/no39.cjs#L153-L171) |
| 18–19 | Khóa giữa phiên riêng cho GET và DELETE | 403 `session_required` | Đúng cả hai lần, không xóa. Khôi phục trạng thái trong finally | Đạt · [Khóa](../../../tests/no39.cjs#L168-L181) |
| 20–21 | U1/U2 gửi `user_id` khác, đổi ID ở No9, No13 và DELETE | Chỉ thấy tiền của chủ, sai chủ như không tồn tại | GET Trà 1 / 240000 / 90000 / 150000 đúng ID. Đổi ID trả 404 như ID 2147483647. Vue về No6/11, toàn bộ đơn hai chủ không đổi | Đạt · [Hai chiều](../../../tests/no39.cjs#L182-L203) |
| 22, 49 | Thiếu/sai CSRF, body sai, quá 1 MiB, sai phương thức | 403 riêng cho CSRF và lỗi helper | `invalid_csrf`, 400/413/415/405. Vue vẫn hiện danh sách 10, không về đăng nhập | Đạt · [HTTP](../../../tests/no39.cjs#L204-L214) · [Vue](../../../tests/no39.cjs#L440-L446) |
| 61 | Giữ GET A sau khi PHP đã trả, đăng nhập B ở tab thứ hai rồi thả phản hồi | Xóa lọc và dữ liệu A, hết trạng thái tải | Vue chỉ hiện ID 96–87 của B, không còn ID 2 | Đạt · [Hai tab](../../../tests/no39.cjs#L559-L600) |
| 62 | Logout qua menu ở tab khác | Mất quyền và ẩn số liệu | Tab danh sách hiện đăng nhập, không còn bảng hay tổng | Đạt · [Logout](../../../tests/no39.cjs#L601-L606) |
| 63–64 | Đổi cookie rồi tìm hoặc xác nhận xóa | GET 403 thiếu phiên, DELETE 403 sai vai trò | Vue về đăng nhập cả hai lần. Phiên Admin vẫn hoạt động, SQL hai chủ giữ số ban đầu | Đạt · [Đổi phiên](../../../tests/no39.cjs#L608-L629) |
| 65 | Admin mở trực tiếp `#orders` | Về đăng nhập tại tab hiện tại | Không có bảng hay tổng. `session.php` vẫn trả vai trò Admin | Đạt · [Phiên Admin](../../../tests/no39.cjs#L631-L636) |
| 66 | Trùng tên và ảnh, đổi A sang B qua API, mất mạng lúc focus | Ẩn dữ liệu, thử lại đúng chủ | Không còn header, lọc, bảng và tổng khi chưa xác minh. Thử lại hiện ID 96 của B | Đạt · [Marker](../../../tests/no39.cjs#L637-L650) |
| 67 | Từ Home B, đổi cookie sang A qua API rồi ngắt `session.php` khi mở Đơn hàng | Ẩn header và danh sách, chưa gửi yêu cầu đơn hàng | 0 yêu cầu trước khi thử lại. Sau đó đúng 1 GET, dòng đầu ID 48 và số liệu khớp SQL của A | Đạt · [Chuyển màn hình](../../../tests/no39.cjs#L651-L673) |
| 68–70 | Đổi cookie A/B qua API trên danh sách đang mở, không phát focus hay storage, rồi tìm, chuyển trang hoặc xóa | Header và đơn hàng cùng chủ, bỏ lọc cũ, không xóa nhầm | GET hiển thị lại trang 1 với ID đầu 96 của B hoặc 48 của A. DELETE nhận 409. SQL của mỗi chủ vẫn là 48 / 9360000 / 3960000 / 5400000 | Đạt · [Chromium](../../../tests/no39.cjs#L674-L715) · [Vue](../../../final-frontend/tests/session-avatar.test.js#L2246-L2286) |
| 71 | B xác nhận xóa, giữ phản hồi CSRF rồi đăng nhập A trước khi thả phản hồi | Không lộ bảng B sau khi xác minh, không tự xóa lại | 1 DELETE trả 403 `invalid_csrf`, header và ID 48 của A, SQL mỗi chủ vẫn 48 đơn | Đạt · [Chromium](../../../tests/no39.cjs#L716-L740) · [Vue](../../../final-frontend/tests/session-avatar.test.js#L2373-L2432) |
| 72 | GET trả HTTP 403 và JSON có `code: 401` | Về đăng nhập | Không còn bảng hoặc tổng, hiện ô đăng nhập | Đạt · [Chromium](../../../tests/no39.cjs#L742-L749) · [Vue](../../../final-frontend/tests/session-avatar.test.js#L2362-L2371) |
| 73–74 | Tìm kiếm khi mã phiên của danh sách sai định dạng hoặc liên tục lệch | Ẩn bảng và tổng, dừng gọi API, cho thử lại | Sai định dạng dừng sau 1 GET danh sách. Lệch liên tục dừng sau 2 GET danh sách và 1 lần xác minh phiên. Bấm “Thử lại” tải đúng đơn của chủ hiện tại | Đạt · [Chromium](../../../tests/no39.cjs#L751-L780) · [Vue](../../../final-frontend/tests/session-avatar.test.js#L2434-L2503) |
| 75 | Giữ GET trang 2 của A, đăng nhập B qua API rồi thả phản hồi A, không có focus hoặc storage | Bỏ trang cũ, tải trang 1 của B | Header B, ID đầu 96, không hiện ID 38 của A. Vue còn kiểm tra phiên hết hạn, Admin, mã sai, mất mạng và 401 đến muộn | Đạt · [Chromium](../../../tests/no39.cjs#L782-L802) · [Vue](../../../final-frontend/tests/session-avatar.test.js#L2505-L2550) · [Hủy yêu cầu cũ](../../../final-frontend/tests/session-avatar.test.js#L2596-L2621) |
| 76 | Đổi B sang A qua API, xác nhận xóa rồi ngắt cả CSRF và lần kiểm tra phiên đầu | Ẩn bảng B, thử lại chỉ tải đúng chủ | 1 GET CSRF, 0 DELETE. Thử lại thấy ID đầu 48 của A. SQL cả hai chủ giữ nguyên 48 đơn và ba tổng | Đạt · [Chromium](../../../tests/no39.cjs#L804-L819) · [Vue](../../../final-frontend/tests/session-avatar.test.js#L2552-L2594) |
| 77 | Lọc Trà rồi ngắt kiểm tra phiên sau khi nhận trang 2 | Ẩn dữ liệu tới khi xác minh, giữ truy vấn nếu cùng phiên | Thử lại vẫn thấy Trà, trang 2, 12 đơn. Vue dùng lọc đã áp dụng dù có nháp mới | Đạt · [Chromium](../../../tests/no39.cjs#L821-L835) · [Vue](../../../final-frontend/tests/session-avatar.test.js#L2672-L2701) |
| 78 | Xác nhận xóa khi CSRF chỉ chứa khoảng trắng | Không gửi lệnh xóa | 0 DELETE, SQL của A vẫn 48 đơn, bộ lọc Trà được giữ | Đạt · [Chromium](../../../tests/no39.cjs#L837-L846) · [Vue](../../../final-frontend/tests/session-avatar.test.js#L2552-L2594) |
| 79 | A lọc KH00001 và xóa, chuyển sang B trước khi trả DELETE 200, ngắt GET tải lại | Không hiện mã đơn hoặc lọc cũ, không xóa lại | B thấy trang 1 với ID đầu 96, lọc trống và không có thông báo xóa. Chỉ 1 DELETE, SQL còn 47 đơn của A và đủ 48 đơn của B | Đạt · [Chromium](../../../tests/no39.cjs#L848-L875) · [Vue](../../../final-frontend/tests/session-avatar.test.js#L2623-L2670) |
| 80 | Lọc Trà, bấm Sau, ngắt cả GET danh sách và kiểm tra phiên | Khi có mạng, chỉ cần bấm Thử lại một lần | Ẩn bảng và thông tin tài khoản khi mất mạng. Cùng phiên tải thêm đúng 1 GET đơn, trang 2 của 12 đơn Trà, không gửi DELETE. Vue còn kiểm tra đổi chủ và mất mạng kéo dài | Đạt · [Chromium](../../../tests/no39.cjs#L877-L893) · [Vue](../../../final-frontend/tests/session-avatar.test.js#L2746-L2797) |
| 81 | Đăng nhập User qua form, mở No11 rồi đổi sang Admin qua API và quay lại tab | Không hiện email cũ, vẫn giữ phiên Admin | Hai ô đăng nhập đều trống, không còn bảng hoặc tổng. GET phiên vẫn trả vai trò Admin. Vue kiểm thêm sự kiện storage và hết phiên | Đạt · [Chromium](../../../tests/no39.cjs#L895-L913) · [Vue](../../../final-frontend/tests/session-avatar.test.js#L2703-L2744) |

[4 ca hồi quy Vue](../../../final-frontend/tests/session-avatar.test.js#L2186-L2232) kiểm tra đường vào từ Home và Khách hàng khi mất mạng, cùng GET 403 thiếu lý do hoặc có lý do lạ. Cả 4 thất bại ở `8df0cbb` và đạt sau khi sửa.

### KT-05

| Ca | Dữ liệu và bước thực hiện | Mong đợi | Thực tế trên Vue, HTTP và DB | Kết quả và minh chứng |
|---|---|---|---|---|
| 45 | U6 có đúng ví dụ mục 9, 200000 thu 50000, 300000 đủ, hủy 90000 | 3 / 500000 / 350000 / 150000 | SQL, GET và No11 đúng 3 / 500000 / 350000 / 150000. No6, thẻ No9 đếm 2, bảng No9 có 3 | Đạt · [Ba đơn](../../../tests/no39.cjs#L408-L415) |
| 46 | Tách ca #40 bằng cách xóa đơn đủ, còn một phần và hủy cùng kỳ | 2 / 200000 / 50000 / 150000 | 2 / 200000 / 50000 / 150000. No6 và thẻ No9 đếm 1 | Đạt · [Cùng kỳ](../../../tests/no39.cjs#L416-L420) |
| 47 | Xóa đơn hợp lệ cuối, thử xóa khách khi còn đơn hủy, xóa đơn hủy | Chặn xóa khách, giữ loại và mốc | 1 / 0 / 0 / 0, DELETE khách 409, sau đó 0 / 0 / 0 / 0. Khách không đổi | Đạt · [Xóa cuối](../../../tests/no39.cjs#L421-L430) |
| 57 | U8 Lead loại 1 mốc NULL. Từ No11 tạo qua No12, 2 × 100000 thu 50000, quay lại | Chuyển loại 2, 1 / 200000 / 50000 / 150000 | Đúng số ở SQL, HTTP, No11/9. `converted_at` có giá trị | Đạt · [Tạo](../../../tests/no39.cjs#L492-L513) |
| 58 | Sửa bằng nút Sửa thành 3 sản phẩm, thu đủ. Mở bằng mã và hủy | 300000 thu đủ, sau hủy tiền bằng 0 | 1 / 300000 / 300000 / 0 rồi 1 / 0 / 0 / 0. Thẻ No9 và No6 đếm 0, mốc không đổi | Đạt · [Sửa](../../../tests/no39.cjs#L514-L524) |
| 59 | Thêm một lịch sử giả rồi xóa đơn cuối của U8 | Không đảo chuyển đổi hay xóa lịch sử | GET và SQL 0 / 0 / 0 / 0. No6/9 đếm 0, No9 còn lịch sử. Loại 2 và mốc cũ giữ nguyên | Đạt · [Đối chiếu](../../../tests/no39.cjs#L525-L538) |

### KT-07

| Ca | Dữ liệu và bước thực hiện | Mong đợi | Thực tế trên Vue, HTTP và DB | Kết quả và minh chứng |
|---|---|---|---|---|
| 3–4, 9–10 | Từng User seed, F5, URL cũ, qua mọi trang 10 và 20 | 48 / 9360000 / 3960000 / 5400000 | Cả hai đúng 48 / 9360000 / 3960000 / 5400000. Ban đầu 10, STT 11/21. ID theo ngày và ID giảm, mỗi trang khớp SQL | Đạt · [Phân trang](../../../tests/no39.cjs#L109-L131) |
| 5, 11 | Mỗi User chọn 1+2, gõ nháp, qua trang 2 cỡ 20 rồi đổi về 10 | 24 / 6480000 / 1080000 / 5400000 | Mỗi User đúng 24 / 6480000 / 1080000 / 5400000, trang 2 có 4. Đổi cỡ về trang 1, nháp không tác động | Đạt · [Trạng thái](../../../tests/no39.cjs#L120-L135) |
| 8, 14 | Mã một phần, tên có dấu, Trà, khoảng trắng Unicode, thử mã đơn ở ô sản phẩm | AND đúng hai ô, không tìm theo mã đơn | HTTP 200, ID và tổng khớp LOCATE ở từng chủ. Trắng trả 48, DH000001 trả 0 | Đạt · [Từ khóa](../../../tests/no39.cjs#L131-L151) |
| 23–30 | Kiểu sai, UTF-8 lỗi, 101 ký tự, mảng lồng, trạng thái lỗi, ngày sai/đảo, page, per_page, ID | 422 đúng trường, không bỏ qua phần tử sai | 23 query và 9 ID bị từ chối đúng trường. Trạng thái lặp 1,1,2 có 24 đơn. Trang 1000000 về 3 | Đạt · [Đầu vào](../../../tests/no39.cjs#L215-L231) |
| 31–32 | U5 riêng 14 đơn, cỡ 10 trang 1 rồi 2 và cỡ 20 | 14 / 1600000 / 350000 / 1250000 | 10, 4, 14 dòng hiển thị. Mỗi lần đều 14 / 1600000 / 350000 / 1250000. No6 và thẻ No9 đếm 13, bảng No9 có 14 | Đạt · [Trang 2, STT 11–14](page-2.png) |
| 33 | Chỉ hủy, sau đó Bỏ lọc | 1 / 0 / 0 / 0 | 1 / 0 / 0 / 0 dù đơn hủy có thành tiền 90000. Bỏ lọc trả lại 14 | Đạt · [Chỉ hủy](../../../tests/no39.cjs#L297-L300) |
| 34 | Tìm riêng `!`, `%`, `_`, `!%_` và chuỗi không khớp | Ký tự nguyên nghĩa. Rỗng 0 / 0 / 0 / 0 | Mỗi ký tự khớp đúng 1 đơn 100000. HTML hiển thị nguyên văn. Rỗng 0 / 0 / 0 / 0 và thông báo | Đạt · [Văn bản](page-2.png) |
| 35–36 | Ngày 02/03/2025, chỉ từ hoặc chỉ đến | Gồm biên, lần lượt 3 và 12 | 3 / 500000 / 350000 / 150000 và 12 / 1400000 / 300000 / 1100000. Cả 14 đơn khác ngày tạo | Đạt · [Một đầu](../../../tests/no39.cjs#L309-L324) |
| 37–39 | Cùng ngày 03/03, khoảng 01–02/03, từ năm 2099 | 2, 12 và 0 đơn | 2 / 200000 / 50000 / 150000, 12 / 1400000 / 300000 / 1100000 và 0 / 0 / 0 / 0 | Đạt · [Hai biên](../../../tests/no39.cjs#L309-L324) |
| 40–41 | Thử + phần + 1,2 + 02–03/03. Sau đó hai từ khóa dài và ngày đảo | 1 đơn đúng phạm vi, chặn sai ở Vue | 1 / 200000 / 50000 / 150000, sau đó 3 lỗi cạnh trường và 0 GET | Đạt · [Kết hợp](../../../tests/no39.cjs#L325-L345) |
| 42 | Hủy xác nhận DH000012 | 14 / 1600000 / 350000 / 1250000 | 0 lần lấy CSRF, 0 DELETE. Vue, GET và SQL giữ 14 / 1600000 / 350000 / 1250000 | Đạt · [Cancel](../../../tests/no39.cjs#L347-L380) |
| 43 | Cỡ 375 px, lọc KH00001, sửa nháp, xác nhận xóa ID 108 | 13 / 1400000 / 300000 / 1100000 | 1 CSRF, 1 DELETE 200, GET đúng bộ lọc. 13 / 1400000 / 300000 / 1100000, No6 và thẻ No9 đếm 12, bảng No9 còn 13. Không tràn trang ở 320/375/390/430/1440 px | Đạt · [Dòng trước xóa](mobile.png), [tổng sau xóa](after.png) |
| 44 | Xóa lại rồi mở No13 bằng ID đã xóa | 404, trở lại No11 | DELETE 404, màn sửa về danh sách 13 đơn | Đạt · [Đơn đã mất](../../../tests/no39.cjs#L402-L406) |
| 48 | U7 có đúng 11 đơn, xóa STT 11 ở trang 2 cỡ 10 | Trang 1, đủ 10 | 11 / 1100000 / 0 / 1100000 thành 10 / 1000000 / 0 / 1000000, STT 1–10 | Đạt · [Lùi trang](../../../tests/no39.cjs#L432-L439) |
| 50 | Xóa trước ở DB thử khi Vue đã chọn dòng | 404 và đối chiếu lại | Vue báo không tìm thấy, GET và SQL còn 9 | Đạt · [404](../../../tests/no39.cjs#L447-L454) |
| 51 | Để PHP xóa xong, ngắt phản hồi rồi ngắt GET | Ẩn số cũ, chỉ thử lại GET | DELETE bên PHP 200, SQL còn 8. Vue không còn bảng và tổng cho tới GET 200, đúng 1 DELETE | Đạt · [Mất phản hồi](../../../tests/no39.cjs#L455-L469) |
| 52–56 | Mất mạng, 503, HTML 403, JSON hỏng, thiếu totals | Có Thử lại, không hiện rỗng hay về đăng nhập | 5 trường hợp đều ẩn số cũ, GET lại 8 đơn theo bộ lọc đã áp dụng. Ca 56 chỉ bỏ `totals` từ phản hồi thật đã kiểm tra đúng `session_marker` và SQL | Đạt · [Lỗi tải](../../../tests/no39.cjs#L470-L490) |
| 60 | U9 có 10001 đơn cùng ngày, chuyển trang, xóa một dòng trang 2 rồi xóa kèm chủ giả | 10001 × 998999999001, giữ trang 2 | SQL, JSON và Vue giữ chính xác 9990998990009001 đ. Sau xóa giữ trang 2, trang 3 bắt đầu STT 21. Chủ giả bị bỏ qua | Đạt · [Tổng lớn](../../../tests/no39.cjs#L540-L557) |
| 82 | U2 mở No8, nhập tên chỉ có `U+FEFF`, bấm Xác nhận | 422 theo tên, giữ dữ liệu | POST `customer-edit.php` trả 422, Vue hiện “Hãy nhập tên khách hàng.”, SQL `HEX(name)` như trước | Đạt · [Chromium](../../../tests/no39.cjs#L915-L933) · [PHP](../../../tests/php/helpers.php#L103-L107) |
| 83 | Gán tên cũ `EFBBBF` cho khách ở đơn đầu của U2 trên DB thử, mở No11 rồi hủy xóa | Hiện mã khách, đúng liên kết No9, giữ danh sách và tổng | GET 200, 10 dòng trên 48 đơn. Hộp xác nhận dùng cùng mã, hủy không gọi CSRF hay DELETE. Vue, HTTP và SQL khớp 9360000 / 3960000 / 5400000 đ | Đạt · [Chromium](../../../tests/no39.cjs#L935-L947) · [Vue](../../../final-frontend/tests/session-avatar.test.js#L2829-L2856) |
| 84–85 | U2 nhập `U+FEFF` + tab + `U+FEFF` ở No12 rồi No13, nhấn Xác nhận | Lỗi tên sản phẩm trên từng form, không ghi | Cả hai POST trả 422 và `errors.product_name`. Vue hiện “Hãy nhập tên sản phẩm.” Hai lần so SQL đều giữ nguyên toàn bộ 48 đơn | Đạt · [Chromium](../../../tests/no39.cjs#L949-L971) · [PHP](../../../tests/php/helpers.php#L159-L163) |
| 86 | Gán tên cũ `EFBBBF09EFBBBF` cho đơn đầu U2 trong DB thử. Mở No11, qua trang 2 rồi bỏ lọc | Hiện nhãn dự phòng và đúng liên kết sửa, giữ các đơn khác và tổng | GET 200 và Vue hiển thị 10 dòng trên 48 đơn, “Chưa có tên sản phẩm” đúng dòng. HTTP, Vue và SQL khớp 9360000 / 3960000 / 5400000 đ ở cả ba lần đọc | Đạt · [Chromium](../../../tests/no39.cjs#L973-L982) · [Vue](../../../final-frontend/tests/session-avatar.test.js#L2858-L2877) |
| 87 | Gửi DELETE kèm CSRF hợp lệ đến No6, No11 với `"01"`, `1.5`, `"2147483648"` | 422 đúng trường và đúng đối tượng | 6/6 trả `errors.id` tương ứng khách hàng hoặc đơn hàng. So SQL trước/sau, dữ liệu khách và đơn U2 giữ nguyên | Đạt · [HTTP](../../../tests/no39.cjs#L984-L997) · [PHP](../../../tests/php/helpers.php#L58-L62) |

## Đối soát SQL và HTTP

[Truy vấn độc lập](../../../tests/no39.cjs#L54-L109) tính nợ theo từng dòng, tìm bằng LOCATE và so ID theo thứ tự với từng trang HTTP và link Vue. Chọn một tài khoản thử ở mỗi lần chạy. Ví dụ dưới đây dùng U5 khi dừng tại ca 42 rồi 43. Với seed dùng U1 và U2 riêng, thêm điều kiện cần kiểm vào cả hai truy vấn.

```sql
SET @owner = 5;
SELECT COUNT(*) AS rows_found,
       COUNT(IF(o.payment_status = 4, NULL, 1)) AS active_orders,
       IFNULL(SUM(IF(o.payment_status = 4, 0, o.total_amount)), 0) AS revenue,
       IFNULL(SUM(o.paid_amount), 0) AS paid,
       IFNULL(SUM(IF(o.payment_status = 4, 0, o.total_amount - o.paid_amount)), 0) AS due
FROM customers c JOIN orders o ON c.id = o.customer_id
WHERE c.user_id = @owner AND o.user_id = @owner;

SELECT o.id, o.order_code, o.order_date, o.payment_status, o.total_amount, o.paid_amount
FROM customers c JOIN orders o ON c.id = o.customer_id
WHERE c.user_id = @owner AND o.user_id = @owner
  AND (LOCATE('KH00001', c.code) > 0 OR LOCATE('KH00001', c.name) > 0)
ORDER BY o.order_date DESC, o.id DESC;

SELECT id, customer_type, converted_at FROM customers WHERE user_id = @owner;
```

Mẫu lọc thêm cho U1/U2 dùng `AND o.payment_status IN (1,2)` hoặc `AND LOCATE('Trà',o.product_name)>0`. Dữ liệu riêng U5 gồm 11 đơn 100000 chưa thu, 1 đơn 200000 thu 50000, 1 đơn 300000 thu đủ và 1 đơn 90000 hủy. Trích trường HTTP và kết quả SQL đã đối chiếu, lược các header phiên và nội dung không liên quan.

| Mốc | HTTP | SQL dòng / chưa hủy / doanh thu / thu / nợ |
|---|---|---|
| Trước xóa | `GET orders.php?page=2&per_page=10` → 200, 4 dòng DH000004 → DH000001, `total=14` | 14 / 13 / 1600000 / 350000 / 1250000 |
| Chỉ hủy | `GET orders.php?payment_status[]=4` → 200, DH000014 còn trong bảng | 1 / 0 / 0 / 0 / 0 |
| Hủy xác nhận | Không lấy token, không DELETE. GET kiểm lại 200, `total=14` | 14 / 13 / 1600000 / 350000 / 1250000 |
| Xác nhận | `DELETE orders.php` ID 108 → 200, bản ghi DH000012 từ 1 về 0. `GET orders.php?customer=KH00001` → 200, `total=13` | 13 / 12 / 1400000 / 300000 / 1100000 |
| Lặp lại | `DELETE orders.php` ID 108 → 404, GET khi trở lại danh sách → 200 | 13 / 12 / 1400000 / 300000 / 1100000 |

## Tái hiện trên Windows

Chạy PowerShell 7 từ gốc worktree với PHP và Node trong PATH, bộ MariaDB Windows gồm `mysql_install_db.exe`, `mysqld.exe` và `mysql.exe`. Cần Chromium cho Playwright, gồm bản cửa sổ và headless shell. Trên máy kiểm thử đã có shell theo lockfile và Chromium cửa sổ ở thư mục `chromium-1248`. Nếu Playwright đã có trình duyệt mặc định, bỏ dòng đặt `PW_EXECUTABLE_PATH`.

```powershell
Get-ChildItem final-api,tests/php -Recurse -Filter *.php | ForEach-Object {
    php -l $_.FullName
    if ($LASTEXITCODE) { throw $_.FullName }
}
php tests/php/helpers.php
php tests/php/customer_activity.php
php tests/php/customer_activity_model.php
Push-Location final-frontend
npm ci
node --test --test-forbid-only "tests/**/*.test.js"
npm run build
Pop-Location
npm ci --prefix tests
$env:MARIADB_BIN = 'D:/xampp/mysql/bin'
$env:PW_EXECUTABLE_PATH = "$env:LOCALAPPDATA/ms-playwright/chromium-1248/chrome-win64/chrome.exe"
$env:NO39 = '1'
$env:NO39_T2 = '1'
node tests/no35.cjs
if ($LASTEXITCODE) { throw 'No11 hoặc T2 lỗi' }

Remove-Item Env:NO39, Env:NO39_T2
$env:NO35_IPV4 = '1'
$env:NO37 = '1'
node tests/no35.cjs
if ($LASTEXITCODE) { throw 'No12/13 lỗi' }
git diff --check
git status --short
```

- Mỗi lượt CLI tạo datadir và bản sao PHP riêng dưới thư mục tạm. Chỉ tắt OPcache trên hai tiến trình PHP thử để đọc lại cấu hình ngay sau khi chuyển từ `information_schema` sang DB thử. Chỉ dùng loopback, DB cổng 33355. Đối chiếu `@@datadir` qua CLI và hai PHP trước khi tạo DB, kiểm lại tên `test35` cùng datadir trước khi seed. Dừng nếu thiếu/lệch dấu, DB không trống hoặc FK tắt. `marker.php` tạm chỉ đọc và không được đưa vào ứng dụng. Mỗi lệnh SQL kiểm mã thoát. Nạp theo [hướng dẫn](../../../database/README.md) trong cùng tháng. Kết quả test 02 là `3 2 1 3 0`, test 03 là `PASS 6 1 5 1 15`, test 04 là `PASS 12 5 14 8`.
- `NO39_T2=1` chạy `npm --prefix tests run test:t2` khi PHP 8000 đã sẵn sàng rồi kiểm lại dấu. Bộ T2 tự mở Vite 5173. Sau đó No11 dùng bản build ở 5173 đã kiểm dấu riêng, [kịch bản CLI](../../../tests/no39.cjs) tạo User giả theo mã ngẫu nhiên của lượt. U5 cho 14 đơn, U6 cho ba đơn, U7 cho 11, U8 cho Lead, U9 cho tổng lớn với bảng số ảo của MariaDB. Đặt thêm `NO39_SHOTS=1` nếu chủ động muốn ghi lại ba ảnh minh chứng. Khi bỏ `NO39_T2`, No11 dùng API 18351.
- Mỗi lượt kết thúc bằng `finally` đóng Chromium, dừng đúng tiến trình con và xóa thư mục tạm đã kiểm đường dẫn, gồm DB riêng, phiên, bản sao API và bản build. Không trỏ cấu hình thật vào DB thử, không tắt FK, không DROP/TRUNCATE bảng. Không chạy song song hai lượt dùng cùng cổng.

- Kiểm tra bổ sung No6, No8 và No2 theo [quy trình integration](../../../tests/ci/run.sh). Chạy `php tests/customer_list_test.php`, `php tests/customer_edit_test.php` và `php tests/admin_users_test.php` từ bản sao `final-api` trỏ vào DB thử `crm_ci`, sau khi xác minh dấu DB và cấu hình Mailpit riêng. Dùng SMTP cổng 11072, HTTP Mailpit 18072 và `CRM_TEST_BASE_URL=http://127.0.0.1:18772/app/controller`. Dọn bản sao và DB sau khi chạy.

## Kết quả và phần còn lại

| Kiểm tra local | Kết quả |
|---|---|
| PHP lint, helper, lịch sử và rollback | 50/50 tệp, 116/116 helper, 29/29 và 3/3 |
| `npm ci` frontend và `npm ci --prefix tests` | Cả hai mã thoát 0, không đổi lockfile |
| Node gồm [API](../../../final-frontend/tests/api.test.js) và [component](../../../final-frontend/tests/session-avatar.test.js), `npm run build` | 320/320, 0 bỏ qua, build đạt |
| Database, [T2](../../../tests/t2/t2.spec.js), No11 | 3/3 bộ SQL, 5/5 T2, 87/87 nhóm No11 gồm kiểm dấu |
| [No6](../../../final-api/tests/customer_list_test.php), [No8](../../../final-api/tests/customer_edit_test.php) và [No2](../issue-31-no2.md) | No6 đạt 34/34. No8 đạt HTTP/SQL. No2 đạt 123/123, gồm Delete, Reset và Mailpit. Dùng bản sao API ở cổng 18772, MariaDB 10.4.32 riêng ở 33472, kiểm dấu CLI và HTTP trước khi ghi |
| [No12/13](../issue-37-no13/README.md) trên DB mới | 132/132 gộp, gồm kiểm biên nhận khi mất phản hồi sau ghi |
| `git diff --check`, `git status --short` | Kiểm diff đạt. Đã kiểm phạm vi 23 tệp của PR, gồm mã nguồn, test, sổ tiến độ, biên bản và ba ảnh. |

Các lượt đầu phát hiện selector No13 đếm cả nhóm lọc và chọn hai link cùng URL khi quay lại No11. Đã tách nhóm lọc khỏi kiểm tra form cũ và kiểm riêng cả mã đơn lẫn Sửa. Ca No9 T2 tìm KH00001 trước khi mở đúng ID vì đơn 1–4 nằm ở trang cuối. Không đổi thứ tự seed hoặc cỡ trang để chạy test.

**Đối chiếu checkbox #39** · Năm việc triển khai lần lượt có bằng chứng ở ca 3–14 và 23–41, 31–32, 57–58 và 82–86, 31–39 và 60, 42–51, 59 và 87, 15–22 và 61–81. Năm nhóm kiểm thử có kết quả trong KT-02, KT-05 và KT-07 ở trên. Hồ sơ hợp đồng, test, lệnh và bằng chứng nằm trong biên bản này và [sổ tiến độ](../../../PROGRESS.md). Không phát hiện lỗi No11 còn tái hiện trong các ca đã chạy.

**CI và review** · Đã ghép `main` sau [#70](https://github.com/ngynneyu/team_19_no_3/pull/70), giữ kiểm tra phiên cho Admin và User. Xem [Checks của PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72/checks) và [mô tả PR](https://github.com/ngynneyu/team_19_no_3/pull/72) để đối chiếu SHA đầu nhánh với kết quả CI mới nhất. Chờ Hưng review, chưa merge. Giữ các ô T4 và KT dùng chung ở trạng thái mở. Xác minh bằng chứng trên main trước khi đóng #39.
