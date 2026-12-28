# Dữ liệu sơ bộ — No.3 CRM

Nguồn: mục DB và các màn hình trong [đặc tả No.3](../requirements/No3_quan_ly_khach_hang_crm.md). Chưa có schema SQL, database hoặc seed được tạo. Bản này mô tả nguồn và đề xuất ràng buộc, chưa phải thiết kế SQL đã nghiệm thu.

## Năm bảng theo đề

Mỗi bảng có PK `id` tự tăng. Giữ tên cột theo nguồn.

| Bảng | Các trường |
|---|---|
| admins | id, login_id, password, actived_flag, reset_password_token, updated, created |
| users | id, email, password, name, avatar, status, activation_token, token_expired, last_login, reset_requested, reset_requested_at, updated, created |
| customers | id, user_id, code, name, customer_type, email, phone, facebook_url, note, next_contact_at, converted_at, updated, created |
| customer_activities | id, user_id, customer_id, activity_type, activity_at, content, next_contact_at, created |
| orders | id, user_id, customer_id, order_code, order_date, product_name, quantity, unit_price, total_amount, payment_status, paid_amount, note, edit_version, updated, created |

No13 tăng `orders.edit_version` trong giao dịch sửa đơn để nhận biết hai lần thay đổi cùng giây. Xem [nâng cấp DB](../../database/README.md#no13).

`users.password varchar(255)` lưu bằng `password_hash()` và kiểm tra bằng `password_verify()`. Giữ nguyên schema bảng `admins`, gồm `password varchar(64)`, theo [quy định về schema và mật khẩu](../requirements/lecturer-note.md). Thuật toán xác thực mật khẩu admin cần được xác định từ mã xử lý hoặc SQL mẫu của giảng viên trước khi triển khai API.

Phone lưu chuỗi để giữ số 0 đầu. Tiền lưu DECIMAL số nguyên đồng theo đề, không dùng float.

## Quan hệ

```mermaid
erDiagram
    users ||--o{ customers : owns
    users ||--o{ orders : owns
    users ||--o{ customer_activities : owns
    customers ||--o{ orders : has
    customers ||--o{ customer_activities : has
```

admins độc lập, chỉ quản lý tài khoản. Không thêm bảng công ty/tenant, sản phẩm, dòng đơn hoặc tồn kho vì đề không có các nghiệp vụ đó.

## Ràng buộc nguồn đã rõ

- UNIQUE admins.login_id và users.email.
- UNIQUE (customers.user_id, code), (user_id, email), (user_id, phone). Email/phone không nhập lưu NULL; cho phép nhiều khách thiếu một loại liên hệ.
- UNIQUE (orders.user_id, order_code).
- user status: 0 chưa kích hoạt, 1 hoạt động, 2 khóa. customer_type: 1 Lead, 2 khách hàng. payment_status: 1 chưa thu, 2 thu một phần, 3 đã thu, 4 hủy.
- Liên kết orders/customer_activities tới customers phải cùng user_id. Không tin user_id hoặc customer_id từ client mà không kiểm tra quyền.

## Đề xuất khi tạo SQL

- NOT NULL cho chủ sở hữu, mã/tên, loại/trạng thái và dữ liệu nghiệp vụ bắt buộc. NULL cho liên hệ hoặc thời điểm được nguồn cho phép trống. Chi tiết từng cột đối chiếu nguồn trước khi tạo SQL.
- Foreign key từ customers tới users; orders và activities tới users/customers. Chặn liên kết khác chủ tại server; xem xét FK ghép nếu cần bảo đảm thêm tại DB.
- Chặn xóa user có customers và khách có orders, kể cả đơn hủy. Xóa activities cùng khách trong transaction khi khách được phép xóa.
- Index theo user/ngày tạo, user/ngày đơn, user/hẹn chăm sóc và khách/thời gian chăm sóc theo truy vấn thực tế.
- Sinh mã, tạo đơn/chuyển đổi và cập nhật lịch sử/hẹn dùng transaction; UNIQUE là lớp bảo vệ cuối khi xử lý đồng thời. Không coi MAX + 1 trong transaction đơn thuần là đủ chống tranh chấp.

Seed khi triển khai nên có ít nhất hai user để thử tách dữ liệu, khách/đơn đủ trạng thái, lịch sử chăm sóc đến/quá hạn và đơn trải trên 12 tháng theo gợi ý của bảng phân công. Chỉ dùng dữ liệu giả lập.

Phần SQL của Hưng được theo dõi tại [#11](https://github.com/ngynneyu/team_19_no_3/issues/11), của Vinh tại [#12](https://github.com/ngynneyu/team_19_no_3/issues/12), của Uyên tại [#13](https://github.com/ngynneyu/team_19_no_3/issues/13). Uyên tổng hợp và đối chiếu các quan hệ ở [#4](https://github.com/ngynneyu/team_19_no_3/issues/4). Xem [thứ tự bàn giao và import](../../database/README.md).
