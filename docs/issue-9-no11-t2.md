# #9 · CV-T2-07 · No11 — bàn giao T2

Bản thử từ `881fc77b752e4a98fd0805df205b4161cb2dd8f8` trên Windows, PHP 8.6.0 (PDO MySQL), MariaDB 10.4.32, Node 26.14.0, Vue 3.5.47, Vite 8.4.1 và Chromium 151.0.7922.34.

## Chạy và ghép với #7

1. Dùng DB thử trống, nạp `database/01_admins_users.sql` → `02_customers.sql` → `03_orders_activities.sql`. Lần kiểm tra này dùng DB `no11` trên MariaDB riêng ở cổng 33919. Chỉ chỉnh kết nối trong bản sao tạm của `final-api` và chạy PHP tại 127.0.0.1:8000 với thư mục gốc là bản sao đó.
2. Trong `final-frontend`, chạy `npm ci`, `npm run build` và `php -S 127.0.0.1:5173 -t dist`. Đăng nhập ở `http://127.0.0.1:5173/` với tài khoản mẫu của 01 rồi mở `/orders.html` trên cùng máy chủ.
3. #7 chưa chốt đường dẫn No11. Khi ghép Home User, gắn `src/components/OrderList.vue` vào đường dẫn nhóm thống nhất, xử lý sự kiện `access-denied` kèm thông báo trong luồng đăng nhập chung. Có thể bỏ trang độc lập và mục build bổ sung sau khi ghép. Hiện trang độc lập thông báo lỗi 403 rồi quay về `./`. Nếu phiên Admin còn hiệu lực, trang gốc vẫn hiển thị phiên Admin.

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

## Kết quả ngày 15/12/2026

- Ngày trùng xếp ID giảm dần. Riêng DB thử, tạm chuyển ngày đặt ID 1 sang 2030-01-01, kết quả đầu là 1, 48, 47, 46, 45. Khôi phục ngày cũ và kiểm tra lại được 48, 47, 46, 45, 44.
- Đổi `user_id` trên URL sang chủ kia vẫn trả đúng 48 ID của phiên cho cả hai User. Thiếu phiên trả 403 `session_required`, Admin trả 403 `wrong_role`. Vue thông báo và trở về trang gốc ở cả hai ca.
- Tạm khóa User 1 sau đăng nhập trong DB thử, GET trả 403 `session_required`. Khôi phục trạng thái, đăng nhập lại và lấy đúng 48 đơn.
- Từ khóa dạng mảng, quá 100 ký tự hoặc UTF-8 lỗi trả 422. POST trả 405. Playwright giữ rồi ngắt yêu cầu để kiểm tra trạng thái tải và lỗi mạng. Bấm Thử lại lấy lại 48 dòng, tìm tiếp KH00001 + sen được ID 2.
- PHP lint hai file mới đạt. `node --test tests/api.test.js` đạt 20/20. `npm run build` tạo được cả hai trang.
- Chưa nghiệm thu sau logout thật và đăng nhập lại sau logout vì #7 chưa có `logout.php`. Khi #7 sẵn sàng, đăng xuất từ Home, gọi lại GET với phiên cũ (403 `session_required`), kiểm tra Back và tải lại, sau đó đăng nhập User khác để đối chiếu bảng trên.
