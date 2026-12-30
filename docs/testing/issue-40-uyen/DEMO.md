# Demo T4 · Vinh và Uyên

**30/12 · KT-03 Gmail thật · Uyên đã nhận đủ 2/2 thư** · [Bằng chứng và giới hạn](t4-3012.md#kt-03--gmail-ngoài) · [HTTP, SQL và dọn DB](gmail-3012.txt). Lượt dùng Mailpit được ghi riêng.

## 30/12 · Demo No1–4, No13 và nghiệm thu chung

[Bảng bàn giao, môi trường và bằng chứng](t4-3012.md). Dùng dữ liệu thử, hai phiên trình duyệt riêng cho User và Admin, hộp thư nội bộ trống. [Cấu hình Mailpit trước khi chạy PHP](t4-3012.md#mailpit). Không chiếu mật khẩu, token hoặc liên kết kích hoạt.

1. No3 · Mở `/#register`, nhập tài khoản thử mới, xác nhận và đăng ký. Đối chiếu 201 và User chưa hoạt động. Mở thư thứ nhất trong Mailpit.
2. No4 · Dùng nút kích hoạt từ thư. Cầu nối chuyển về Vue, tài khoản hoạt động. Thử lại theo bộ activate_test trên DB riêng.
3. No1 · Từ quên mật khẩu, gửi yêu cầu cho tài khoản vừa kích hoạt. Kiểm cờ reset = 1. No2 · Admin vào Quản lý user, reset đúng dòng. Kiểm cờ về 0 và thư thứ hai. Khóa, mở khóa, xóa tài khoản thử chưa có khách. Đối chiếu [trạng thái](t4-3012.txt).
4. KT-03 · Dùng register_test và admin_users_test để minh họa lỗi gửi 502 và rollback. Khi kiểm thư ngoài, thay địa chỉ thử bằng hộp thư được phép sử dụng, dùng cấu hình SMTP ngoài repo. Ghi thời điểm, SHA và xác nhận của người nhận. Nếu bổ sung ảnh, chỉ để lại tiêu đề và thời điểm nhận. Lượt 30/12 có xác nhận của Uyên, chưa có ảnh hộp thư. Kiểm thư kích hoạt trước khi yêu cầu reset. Dọn tài khoản sau khi lưu bằng chứng.
5. No13 · Trong cùng phiên User mở hai tab sửa một đơn đang thu 50.000. Xác nhận cả hai nháp trước, lưu 60.000 ở tab A rồi 70.000 ở tab B. Kiểm 409, không ghi đè, bản B còn 70.000. Tải bản mới nhất phải có 60.000, nhập lại 70.000 rồi xác nhận và F5 hai tab. Hưng ghi kết quả kiểm tay riêng.
6. Vinh và Uyên chạy hai lượt tiền và chăm sóc bên dưới trên cùng SHA. Ghi người thao tác, người đối soát SQL và mốc dọn vào #40. Những SHA cũ bên dưới chỉ là lịch sử.

**29/12/2026** · [No11 và J8b sau #74 · bằng chứng và cách kiểm lại](no11-2912.md). Phần dưới lưu hồ sơ No13 của #74. Kiểm thêm Ngày đặt từ / đến, bảng đơn, bước nhập và xác nhận theo `dd-mm-yyyy`.

## No11 · kiểm lỗi 503

Trên bản sao kiểm thử, chạy [lượt ghép 5173/8000](no11-2912.md#ca-503-trên-5173). Đối chiếu mốc 53 trong [log](no11-2912.txt). Chỉ trình bày nút Thử lại trong lỗi danh sách sau khi kiểm tra phiên. Khi thử lại, khớp 8 đơn và tổng nợ 800.000 đ. Không cần ngắt API thật.

## No13 sau góp ý ngày 28/12 · 974a72f + nháp

1. Trên [DB thử đã có edit_version](../../../database/README.md#no13), mở cùng một đơn ở hai tab. Nhập ghi chú “Nháp cần giữ” ở tab thứ hai. Lưu thay đổi ở tab đầu.
2. Bấm Xác nhận tại tab thứ hai. Kiểm [409 ngay bước nhập](preview-conflict.png), sao chép nháp rồi tải bản mới. Lặp lại với tab thứ hai đã xác nhận trước khi tab đầu lưu để kiểm 409 tại bước cập nhật.
3. Trong lượt riêng, sau 409 hãy xóa đơn thử qua No11 ở tab đầu. Bấm Tải bản mới nhất ở tab hai. Kiểm [404 giữ nháp](deleted-conflict.png), sao chép rồi bấm Về danh sách đơn hàng.
4. Chạy [NO40](README.md) để tái hiện A → B → A cùng giây trên DB riêng. Đối chiếu Edit-time, Edit-ABA, Edit-preview, Edit-missing và Edit-missing-confirmed trong [log](review-2812.txt).

## Lượt trước #73

Đề xuất cho buổi ghép, khoảng 6 phút. Chọn một DB **thử** mới theo [hướng dẫn](../../../database/README.md#bàn-giao-sql-ở-t4). Cùng hostname cho Vue và API, dùng User 1 hoạt động của [bộ mẫu](../../../database/04_integration.md). Dùng hai khách mới, liên hệ giả khác nhau, ghi lại mã và ID thực. Mở mysql từ gốc repo. Đối chiếu đúng mã, không dùng tổng của cả 48 đơn seed.

## Lượt 1 · Tiền trước sửa

1. **Vinh** tạo Lead “T4 Tiền” ở No7 với `t4-money@example.test`. Tìm bằng `money@` ở No6, mở No9. **Uyên** dùng Tạo đơn hàng, kiểm khách tự chọn. Tạo “Bút T4” hôm nay, 2 × 100.000, trạng thái 2, thu 50.000. Tạo tiếp một đơn hủy 1 × 90.000 cùng ngày.
2. **Uyên** mở No11, lọc đúng mã khách và hai đầu ngày bằng hôm nay. Đọc **2 dòng, 1 hợp lệ, 200.000 / 50.000 / 150.000**. Chỉ chọn hủy còn 1 dòng, ba số tiền đều 0. **Vinh** đối chiếu No6/9. No9 vẫn có 2 dòng và 1 đơn trên thẻ. Không sửa số đã thu trong lượt này.
3. Dùng [ảnh A](A-two.png), [ảnh B](B-two.png) và [trang cuối](A-last.png) hoặc chạy `NO40` theo [biên bản](README.md) để trình bày tập lớn tách biệt. A thêm 21 đơn 100.000 chưa thu, tổng 2.300.000 / 50.000 / 2.250.000. Lọc 1+2 giảm 23 xuống 22 dòng, chỉ 1 còn 21 dòng, thu 0. Đổi 10/20 chỉ đổi lát cắt, tổng tính trước phân trang. B có 3 × 80.000 thu 40.000 cùng một đơn hủy, không đổi khi A ghi.

## Lượt 2 · Chuyển đổi và chăm sóc

1. **Vinh** tạo Lead “T4 Hẹn” với `t4-care@example.test`. Tìm và mở lại No9. Chưa có đơn hay lịch sử, hai mốc NULL. **Uyên** tạo đơn như lượt 1, chỉ tạo đơn thu một phần. Nhớ `converted_at`. Mở mã đơn, sửa thu 75.000, Xác nhận → Sửa lại → Xác nhận → Cập nhật. Mã và ngày tạo giữ nguyên, nợ 125.000. Xem [trước](partial.png) và [sau](edited.png).
2. **Uyên** chọn **Thêm chăm sóc** trên trang riêng. Dùng giờ máy chủ, T là hôm nay. Sau từng bước mở lại No9, F5 và chạy SQL bên dưới. **Vinh** kiểm hai thẻ cuối, màu đỏ và lọc Cần chăm sóc ở No6 sau B.

| Lần | Thời gian | Hẹn | Điều cần thấy |
|---|---|---|---|
| A gọi điện | T−4 08:15:11 | T−2 09:10:21 | A đứng đầu |
| B gặp mặt | T−3 10:30:17 | T 23:59:59 | Cần chăm sóc tính cả cuối hôm nay |
| C nhắn tin | T−5 07:20:13 | T 12:20:01 | [B, A, C](care-addC.png), giữ B và bốn thẻ tiền. Xóa C vẫn giữ B |
| D email | T−1 16:12:15 | Trống | [D xóa hẹn](care-addD.png). Xóa D khôi phục B. Xóa B [khôi phục A](care-removeB.png) |
| E khác | Trùng A tới giây | T 18:30:22 | ID lớn hơn đứng đầu. Hủy xác nhận xóa E, kiểm còn E. Xóa E rồi A, [hết lịch sử](care-removeA.png) |

3. **Uyên** hủy đơn qua No13. Đơn [vẫn có dòng](cancelled.png), ba tổng về 0. **Vinh** thử xóa khách, chờ 409. **Uyên** vào No11, kiểm mã và tên trong hộp xác nhận, hủy một lần, sau đó xóa thật. **Vinh** mở lại [No9](deleted.png). Không còn đơn nhưng giữ loại và ngày chuyển đổi. Đây là chuyển đổi một chiều khi ghi đơn. Thao tác chủ động đổi loại tại No8 là quyết định riêng.

## Đối soát và khôi phục

Với mỗi lượt thay tên bên dưới. Kiểm chỉ có một khách khớp. Đặt `@since`, `@until` cùng ngày với bộ lọc No11 hoặc cả hai NULL nếu không lọc ngày. `KH` hiển thị trọn đời, `CS` xếp theo giờ thực hiện rồi ID giảm dần. `No11` áp dụng bộ lọc riêng, `ID` là toàn bộ dãy, `Page` là trang đang xem.

```sql
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
SET @owner=1,@label='T4 Hẹn';
SELECT id,code,name FROM customers WHERE user_id=@owner AND name=@label;
SET @cid=(SELECT id FROM customers WHERE user_id=@owner AND name=@label);
SET @customer=(SELECT code FROM customers WHERE user_id=@owner AND id=@cid);
SET @states='',@product='',@since=CURRENT_DATE,@until=CURRENT_DATE,@p=1,@size=10;
SOURCE docs/testing/issue-40-uyen/reconcile.sql
```

Để demo lại, dùng DB thử mới. Có thể dọn bằng UI theo thứ tự đơn → khách thử, chỉ trên đúng mã vừa ghi. Đăng xuất và dừng các tiến trình thử của mình. Bộ tự động tự dọn instance trong `finally`.

## Kiểm riêng bản sửa No13 · sau hai lượt chính

Uyên dùng một đơn thử riêng trên DB tạm, tổng 200.000 đ, đã thu 50.000 đ. Mở cùng đơn trong hai tab, nhập 60.000 và 70.000 đ rồi **xác nhận cả hai trước khi cập nhật**.

1. Lưu tab thứ nhất. Tab thứ hai bấm Cập nhật sẽ nhận [cảnh báo](order-conflict.png). Kiểm tra HTTP 409 với lý do `order_changed`. Bản xác nhận còn 70.000 đ để sao chép.
2. Chọn **Tải bản mới nhất**. Phải thấy 60.000 đ. Chỉ sau khi nhập lại 70.000 đ và xác nhận mới có thể lưu. Kiểm tra F5 cả hai tab.
3. Tại từng mốc, thay `@uid` và `@oid` bằng ID chủ và đơn thử trong câu `SELECT paid_amount FROM orders WHERE user_id=@uid AND id=@oid`. Mong đợi 50.000 → 60.000 → 60.000 → 70.000. Hủy DB tạm sau khi demo. Chạy NO40 để tự tạo và dọn dữ liệu này.
