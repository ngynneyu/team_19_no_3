# Nghiệm thu No9 · Chi tiết khách hàng

**Issue** [#38](https://github.com/ngynneyu/team_19_no_3/issues/38) · **Phụ trách** Vinh · **Review** Uyên.

**Bản đã kiểm** mã nguồn tại `2ff3b985575b928ac1853e6d5f5c447f2f6308ab`, gốc `a976359efbe7772b40ce84e89f5a08081f7182a1`. SHA cuối và CI được ghi trong mô tả [PR #69](https://github.com/ngynneyu/team_19_no_3/pull/69). Đối chiếu đặc tả No9, No6 #36, No8 #33, chăm sóc #34 và No12/No13 #35/#37.

## Đường dẫn và hợp đồng

- Vào bằng tên khách từ No6 hoặc cột Khách hàng của No11, hoặc mở thẳng `/#customer?id=<id>`. Sửa khách dùng `/#customers/edit?id=<id>`, tạo đơn dùng `/#orders/new?customer_id=<id>`, mở mã đơn dùng `/#orders/edit?id=<id>`, và thêm chăm sóc dùng `/#activity-new?customer_id=<id>` theo phần bàn giao #34.
- Bản nghiệm thu dùng Vue `http://127.0.0.1:18038/#customer?id=1` và PHP `http://127.0.0.1:18038/app/controller/`. Vue build với `VITE_API_BASE_URL=/app/controller/`; cấu hình cổng, DB và origin là của bản sao dùng để thử. Bộ Playwright dùng Vue cổng 5173 và PHP cổng 8000, cùng hostname `127.0.0.1`.
- `GET customer-detail.php?id=<id>` qua `src/services/api.js`, gửi cookie phiên. PHP lấy chủ từ `require_user_auth(db())`. Dữ liệu trả về gồm `customer`, `totals`, `orders` và `today` theo múi giờ Việt Nam. Bảng đơn lấy cả đơn hủy, xếp theo ngày đặt rồi ID giảm dần. Số đơn và doanh thu bỏ đơn hủy. Đã thu là tổng `paid_amount`; còn phải thu tính bằng phép trừ decimal trong MySQL.
- Trang dùng khối `CustomerActivities.vue` của #34 với `embedded` và `:show-cards="false"`. GET/POST/DELETE lịch sử tiếp tục qua `customer_activity.php`. `synced` mang `customer_id`, lần chăm sóc gần nhất, hẹn hiện tại và ngày máy chủ để cập nhật hai thẻ. `invalidated` báo cần bỏ snapshot sau khi DELETE có khả năng đã ghi. Sau POST thành công, route thêm quay lại trang chi tiết và nạp lại dữ liệu.

```text
GET customer-detail.php?id=<ID thử> → HTTP 200, trích data.totals của ca hỗn hợp
{"order_count":1,"revenue":"200000","paid":"50000","outstanding":"150000"}

GET customer-detail.php?id=<ID ngoài chủ hoặc không tồn tại> → HTTP 404
{"success":false,"code":404,"message":"Không tìm thấy khách hàng.","data":null,"errors":{}}
```

ID thiếu hoặc sai định dạng tại API trả `422 errors.id`. URL màn hình thiếu ID, ID sai, ngoài chủ hoặc đã xóa quay về No6 với “Không tìm thấy khách hàng.” API trả `403 session_required` khi thiếu phiên, sau logout hoặc bị khóa và `403 wrong_role` khi gọi bằng Admin. Lỗi mạng có nút thử lại.

## Các ca đã chạy

| Ca | Bước và dữ liệu | Kỳ vọng và kết quả |
|---|---|---|
| Khách mới, chưa có đơn/chăm sóc | Mở URL trực tiếp khi đã đăng nhập User. Dùng fixture có email, thiếu điện thoại và Facebook. | Bốn thẻ đầu bằng 0, có thông báo rỗng cho cả đơn lẫn lịch sử. Hai liên hệ thiếu hiện `—`. |
| Tạo đơn và đối chiếu tiền | Từ No9 tạo đơn 2 × 100.000 thu 50.000, thêm một đơn hủy và ghi hai lần chăm sóc. | No12 chọn đúng khách. No9 có 2 dòng đơn. Thẻ lần lượt 1, 200.000, 50.000, 150.000. SQL khớp cả bốn số liệu, No6 khớp số đơn và doanh thu. Nhiều lịch sử không làm nhân số. |
| Thêm, thêm lùi ngày và xóa lịch sử | Hẹn của lần thứ hai lúc 23:59:59 hôm nay. Thêm một lần lùi ngày, thêm lần mới nhất không hẹn, xóa lần mới nhất. | Hẹn ở cuối ngày được tô đỏ. Lần lùi ngày giữ hai thẻ. Lần mới không hẹn làm trống hẹn. Xóa lần mới làm mất đúng dòng và khôi phục hai thẻ, SQL khớp hẹn. |
| Sửa đơn và sửa khách rồi F5 | Từ mã đơn vào No13, sửa tên sản phẩm và tăng đã thu lên 75.000. Từ No9 vào No8 và lưu ghi chú hai dòng, số điện thoại có dấu phân cách và Facebook. | Trở lại No9 đọc tên sản phẩm mới và còn phải thu 125.000. F5 giữ đúng khách. Ghi chú giữ xuống dòng, HTML trong ghi chú hiện như văn bản. Email và điện thoại dùng `mailto:` và `tel:`, Facebook mở tab mới với `noopener`. |
| Tải, thử lại và phản hồi cũ | Chặn một GET rồi thử lại. Đổi ID trong lúc chờ phản hồi ở test Vue. Giữ một GET trong Chrome, tab khác logout và đăng nhập User 2. | Có trạng thái tải, có nút thử lại sau lỗi mạng. Kết quả đến muộn bị bỏ. User 2 chỉ đọc được bản ghi của mình. |
| Hồi quy khi phản hồi thiếu hoặc gián đoạn | Giả lập API chi tiết thiếu ngày tạo và mất phản hồi sau khi bấm xóa lịch sử. Cho lần GET đối chiếu đầu cũng lỗi. | Chi tiết có nút Thử lại. Sau DELETE, hai thẻ cũ được ẩn đến khi lấy lại lịch sử; lần thử lại chỉ gửi GET, không phát lại DELETE. |
| Quyền HTTP | Gọi bằng Guest, Admin, sau logout, sau khóa, thử hai User trùng mã và gửi `user_id` khác. | Đúng mã và lý do theo hợp đồng. ID khác chủ cùng JSON `404` với ID không tồn tại, và UI quay về No6. |
| Hồi quy Playwright | Từ No6 và No11 mở khách seed ID 1; kiểm 6 thẻ và bảng 4 đơn, thứ tự ngày, thấy đơn hủy; từ No9 sang No12 và thử ID 25 ngoài chủ. | Link và ID đúng. Có 3 đơn chưa hủy, doanh thu 780.000, đã thu 330.000, còn nợ 450.000. ID ngoài chủ về No6. |

### Log đối chiếu đã lược dữ liệu nhận diện

```text
SQL sau hai đơn:  COUNT chưa hủy=1  SUM(total_amount)=200000  SUM(paid_amount)=50000  còn lại=150000
No6 cùng khách:    order_count=1  revenue=200000
No9 cùng khách:    bảng=2 dòng, có trạng thái Đã hủy; tổng không đổi sau hai lịch sử
Sau sửa đơn No13: revenue=200000  paid=75000  outstanding=125000
Xóa lần mới nhất: lần gần nhất=2026-02-10 09:00:00; SQL/Vue cùng hẹn 23:59:59 theo ngày Việt Nam
HTTP khác chủ      → 404 đồng nhất; Guest/Logout/Locked → 403 session_required; Admin → 403 wrong_role
```

## Môi trường, lệnh và phần còn lại

- Windows, PHP 8.6.0, MySQL 8.4.13 trong container riêng, Node.js 26.14.0, Vue 3.5.47, Vite 8.4.1, Chrome headless. Nạp SQL 01 → 02 → 03. Script local xác nhận cùng dấu DB qua CLI và HTTP trước khi ghi. Xóa theo đúng ID khách và tài khoản tạo trong lần chạy, giữ khóa ngoại.
- `php -l` đạt **44/44 tệp**; `php tests/php/helpers.php` đạt **69/69 ca**. Hai bộ kiểm tra `tests/php/customer_activity.php` và `tests/php/customer_activity_model.php` chạy thành công.
- Trong `final-frontend`, `npm ci`, `node --test --test-forbid-only "tests/**/*.test.js"` đạt **243/243 test**, `npm run build` đạt.
- Luồng Chrome qua PHP/MySQL thật đạt **8/8 nhóm kiểm tra** trong script local, gồm một nhóm gọi HTTP trực tiếp. Trong `tests`, bộ Playwright đạt **5/5 ca** với Chrome cài sẵn, gồm hồi quy vào No9 từ No6/No11.
- Trước khi đóng #38, Uyên review, CI đạt trên SHA cuối và nhóm ghép vào `main`.
