# #9 · CV-T2-07 · No11 — bàn giao T2

Hưng đã duyệt [PR #23](https://github.com/ngynneyu/team_19_no_3/pull/23). [PR #24](https://github.com/ngynneyu/team_19_no_3/pull/24) đã ghép No11 vào Home User và bổ sung đăng xuất thật. Kiểm tra tích hợp trên nền `main` tại `12083eb03c2814216fdcfdc3b440d147cdbac629`, kèm chuyển hướng từ trang cũ. Chỉ xác nhận phần T2 của C-BB-02.

## Chạy và demo

1. Nạp `database/01_admins_users.sql` → `02_customers.sql` → `03_orders_activities.sql` vào DB thử trống. Cấu hình kết nối trong bản sao local của `final-api/app/common/db.php`. Từ thư mục bản sao `final-api`, chạy `php -S 127.0.0.1:8000`.
2. Trong `final-frontend`, chạy `npm ci`, `npm run build` rồi `php -S 127.0.0.1:5173 -t dist`. Mở [trang đăng nhập](http://127.0.0.1:5173/) qua HTTP. Đăng nhập User 1 bằng tài khoản mẫu của 01, chọn **Đơn hàng** trên Home hoặc header.
3. Nhập `KH00001` và `Trà`, bấm **Tìm kiếm**. Mở menu tài khoản → **Logout**, đăng nhập User 2 và lặp lại. Đối chiếu tên khách và ID trong bảng bên dưới.

Đường dẫn chính là [/#orders](http://127.0.0.1:5173/#orders). Link cũ `/orders.html` chuyển về cùng màn hình. `App.vue` dùng chung header, phiên và xử lý sự kiện `access-denied` của `OrderList.vue`. Nếu mở link khi chưa có phiên, đăng nhập rồi chọn Đơn hàng từ Home.

## SQL đối chiếu

Thay ba biến theo từng dòng dưới đây. Phép tìm chuỗi dùng LOCATE độc lập với LIKE trong model. Chạy với cả hai chủ và so sánh toàn bộ các trường, thứ tự, số dòng API cùng nội dung bảng Vue (kể cả mã khách khi rê chuột).

```sql
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
SET @uid = 1, @kh = 'KH00001', @sp = 'Trà';
SELECT o.id, o.order_code, c.code AS customer_code, c.name AS customer_name,
       o.order_date, o.product_name, o.quantity, o.unit_price,
       o.total_amount, o.payment_status, o.paid_amount
FROM orders o JOIN customers c ON c.id = o.customer_id
WHERE o.user_id = @uid AND c.user_id = @uid
  AND (LOCATE(TRIM(@kh), c.code) > 0 OR LOCATE(TRIM(@kh), c.name) > 0)
  AND LOCATE(TRIM(@sp), o.product_name) > 0
ORDER BY o.order_date DESC, o.id DESC;
```

| Khách | Sản phẩm | User 1 · user01@example.test | User 2 · user02@example.test |
|---|---|---|---|
| Trống hoặc khoảng trắng | Trống hoặc khoảng trắng | 48 dòng, ID 48 → 1 | 48 dòng, ID 96 → 49 |
| 00001 | | 4, 3, 2, 1 · Nguyễn Văn An | 52, 51, 50, 49 · Nguyễn Hải An |
| Văn An | | 4 dòng | 0 dòng |
| | phê | 12 dòng | 12 dòng |
| KH00001 | Trà | ID 2 | ID 50 |
| KH00002 (khách chưa có đơn) | | 0 dòng | 0 dòng |
| KH00001 | xyz | 0 dòng | 0 dòng |
| DH000001 | | 0 dòng | 0 dòng |
| | DH000001 hoặc % | 0 dòng | 0 dòng |

Kết quả SQL, API và Vue khớp từng ca. Gợi ý demo với `KH00001` và `Trà`. Hai bên đều có DH000002, Trà sen, SL 3, thành tiền 240.000 đ, đã thanh toán 90.000 đ nhưng khác tên khách và ID đơn.

## Kết quả tích hợp ngày 15/12/2026

Windows, PHP 8.6.0 (PDO MySQL), MariaDB 10.4.32, Node 26.14.0, Vue 3.5.47, Vite 8.4.1 và Chromium 151.0.7922.34. Playwright dùng bản build với API chuyển tới bản sao PHP ở cổng 18929, DB riêng `no11_final_12083eb` trên cổng 33919. Đã chạy thêm luồng demo qua cổng 5173 và 8000 với cấu hình mặc định của Vue.

- Ngày trùng xếp ID giảm dần. Riêng DB thử, tạm chuyển ngày đặt ID 1 sang 2030-01-01, kết quả đầu là 1, 48, 47, 46, 45. Khôi phục ngày cũ và kiểm tra lại được 48, 47, 46, 45, 44.
- Đổi `user_id` trên URL sang chủ kia vẫn trả đúng 48 ID của phiên cho cả hai User. GET đơn khi thiếu phiên trả 403 `session_required`, Admin trả 403 `wrong_role`. Admin không có menu Đơn hàng. Mở trực tiếp `/#orders` với Admin hoặc mở link cũ khi thiếu phiên đều về đăng nhập.
- Tạm khóa User 1 sau đăng nhập trong DB thử, GET trả 403 `session_required`. Khôi phục trạng thái, đăng nhập lại và lấy đúng 48 đơn.
- Từ khóa dạng mảng, quá 100 ký tự hoặc UTF-8 lỗi trả 422. POST trả 405. Playwright giữ rồi ngắt yêu cầu để kiểm tra trạng thái tải và lỗi mạng. Bấm Thử lại lấy lại 48 dòng, tìm tiếp KH00001 + sen được ID 2.
- Logout từ Home User 1 và từ No11 của User 2 đều gọi `POST logout.php` thành công (200). Gửi lại cookie cũ tới `GET orders.php` trả 403 `session_required`. Back, tải lại và mở URL cũ đều hiện form đăng nhập, không hiện đơn. Sau khi đổi từ User 1 sang User 2, kết quả tìm Trà chuyển từ ID 2 sang 50.
- PHP lint 17 file đạt, helper 12/12, auth 11/11, logout 6/6 trên DB có marker riêng. `npm test` đạt 25/25 (gồm 20 test API client và ca No11 đang hiển thị đơn nhận 403 khi tìm lại). `npm run build` tạo trang chính và trang chuyển hướng.
