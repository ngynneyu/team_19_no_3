# Kết quả máy Uyên · 28/12/2026

**30/12 · #40 · Kiểm lại trên `18cb892`** · [Log](t4-3012.txt) · PHP lint 50/50, tài khoản 356/356, Node 322/322, build đạt, NO40 74/74, No12/13 132/132 gồm hai đơn đồng thời DH000052 và DH000053. Đã bổ sung [cấu hình Mailpit và URL](t4-3012.md#mailpit), kiểm lại Vue đạt 2/2 thư nội bộ. Không gửi thêm Gmail.

**30/12 · KT-03 Gmail thật · Uyên đã nhận đủ 2/2 thư** · [Bằng chứng và giới hạn](t4-3012.md#kt-03--gmail-ngoài) · [HTTP, SQL và dọn DB](gmail-3012.txt). Lượt dùng Mailpit được ghi riêng.

**30/12/2026** · [Kiểm bổ sung No1–4 và tích hợp trên 18cb892](t4-3012.md) · [Kết quả HTTP/SQL và hai tab](t4-3012.txt). Các mục dưới giữ theo ngày chạy cũ.

**29/12/2026** · [Đối chứng 503 và kiểm phiên trên 5173](no11-2912.md#ca-503-trên-5173) · [No11 và J8b sau #74 · bằng chứng và cách kiểm lại](no11-2912.md). Phần dưới lưu hồ sơ No13 của #74. Kiểm thêm Ngày đặt từ / đến, bảng đơn, bước nhập và xác nhận theo `dd-mm-yyyy`.

[Góp ý của Hưng](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8147308145) · `974a72f` + nháp local · [Lệnh và môi trường](README.md) · [Log trước/sau và danh sách tệp](review-2812.txt)

| Góp ý | Tái hiện trên mã nền | Kết quả sau sửa |
|---|---|---|
| 1 · Kiểm trước xác nhận | Tab cũ gửi validate hợp lệ, nhận 200 | [Edit-preview](preview-conflict.png) nhận 409 order_changed ngay bước nhập, giữ nháp chỉ đọc, không ghi. Khi lưu vẫn kiểm lại trong FOR UPDATE. Edit-parallel cho một 200 và một 409 |
| 2 · A → B → A | Sau hai lần lưu đổi rồi trả lại ghi chú, đặt updated về cùng giây trong DB thử. Form đã xác nhận cũ vẫn cập nhật được với 200 | Edit-time chỉ đổi updated trong DB và nhận 409 khi xác nhận. GET không trả hai trường nội bộ. Edit-ABA trả 409, SQL giữ nguyên. Gửi lại hai yêu cầu đã thành công trả đúng biên nhận và không tăng phiên bản. [Model](../../../final-api/app/model/order.php) so cả updated và edit_version trong phiên. Hai lần lưu qua No13 tăng bộ đếm thêm 2 dù thời gian giống nhau. Ghi SQL ngoài No13 phải tự tăng phiên bản để có cùng bảo đảm |
| 3 · Đơn mất khi tải lại | Sau xung đột, xóa đơn thử rồi tải lại. GET 404 từng làm mất nháp | API No11 xóa đơn thành công. Cả [bước nhập](deleted-conflict.png) và [bước xác nhận](deleted-confirmed.png) giữ ghi chú và 70.000 đ sau 404, không cho ghi, chủ động về No11. Mở ban đầu gặp 404 vẫn chuyển về danh sách |
| 4 · SHA | README hướng dẫn checkout 6475721 trước #73 | [README](README.md) dùng SHA nền đầy đủ sau #73, tách kết quả và CI khỏi bản nháp |

[Ca tự động](../../../tests/no40/money.cjs) · DB4 nạp mới và nâng cấp từ dd2751b qua 031 và [040](../../../database/migrations/040_order_edit_version.sql). 96 đơn có edit_version bằng 0, các trường gốc giữ nguyên. SHOW COLUMNS của orders khớp giữa hai DB. NO40 đạt 74/74, thêm Edit-time và Edit-missing-confirmed so với lượt 72 ca. Dọn xong còn FK bật và 1/4/48/96/48 trước khi hủy instance.

**Phạm vi** · Phần bên dưới là lịch sử trước #73, gồm cả trạng thái review và giới hạn tại thời điểm đó. [KT-03 nội bộ](integration-2812.txt) đã chạy riêng. Hưng kiểm thư ngoài và No13, Vinh kiểm B và đối chiếu A trên SHA nhóm chốt.

## Lịch sử máy Uyên · 27/12/2026 · `6475721`

[Lượt cuối sau sửa No13](final-check.txt) · [Biên bản, lệnh và phạm vi](README.md) · [Log đã lọc](acceptance.txt) · [Hồi quy](regression.txt) · [SQL chỉ đọc](reconcile.sql)

## SQL mới và nâng cấp

**DB0–DB4** · 21:22:02 +07, `test35` trống, FK 1. Nạp đúng 6 SOURCE theo [database/README](../../../database/README.md). Ba chữ ký đúng, 5 bảng CRM, 1 Admin, 4 User trạng thái 1/1/0/2, 48 khách, 96 đơn, 48 lịch sử. Không mồ côi, lệch chủ, trùng mã/email/điện thoại theo chủ, thiếu toàn bộ liên hệ hay mất số 0 đầu. Không sai tích, tiền nguyên đồng. Test 04 kiểm khóa, ánh xạ và 8 nhóm thanh toán. DB3 kiểm trước fixture. S1/S2 kiểm lại từng trạng thái với HTTP sau khi thêm dữ liệu của các chủ khác.

| Chủ | Khách / đơn / lịch sử | Đơn trạng thái 1/2/3/4 | Hợp lệ | Doanh thu / thu / nợ SQL = HTTP = Vue | KH00001 |
|---|---|---|---|---|---|
| U1 | 24 / 48 / 24 | 12 / 12 / 12 / 12 | 36 | 9.360.000 / 3.960.000 / 5.400.000 | khách 1, đơn 4→1, 2 lịch sử |
| U2 | 24 / 48 / 24 | 12 / 12 / 12 / 12 | 36 | 9.360.000 / 3.960.000 / 5.400.000 | khách 25, đơn 52→49, 2 lịch sử |

KH00001 của mỗi chủ có 3 đơn hợp lệ, 780.000 / 330.000 / 450.000 đồng. Trên toàn bộ từng chủ, trạng thái 1 có 3.600.000 chưa thu, 2 có 2.880.000 thu 1.080.000, 3 thu đủ 2.880.000, 4 loại 1.200.000. Tổng tiền hợp lệ là 3.600.000 + 2.880.000 + 2.880.000. Hai chủ giống tiền nên cần ca bất đối xứng bên dưới.

**DB4** · `git diff dd2751b 6475721 -- database` cho thấy 01 thêm cột thu hồi phiên và sửa chú thích, thêm migration 031, hai tệp Markdown sửa liên kết/lịch. Không đổi seed. [Bộ thử](../../../tests/no40/database.cjs) đọc 01–03 từ Git tại `dd2751b` của [#19](https://github.com/ngynneyu/team_19_no_3/pull/19), nạp riêng `old40`, xác minh chưa có cột rồi chạy 031 một lần. Cả hai DB có `INT UNSIGNED NOT NULL DEFAULT 0`, bốn giá trị 0 và độ rộng mật khẩu 64/255. Trên DB nâng cấp, FK 1 và toàn bộ cột gốc của cả năm bảng giống trước nâng cấp, không lưu dump.

## KT-07 · No11 trước sửa

Mỗi ô là **dòng / doanh thu / thu / nợ**, đơn vị đồng. Cột hợp lệ chỉ tính đơn khác 4. HTTP GET 200 kiểm kiểu chuỗi của ba tổng và số nguyên của tổng dòng. Vue kiểm cả chữ tiền, số dòng và thứ tự ID bằng liên kết. [Log M](acceptance.txt) có đủ dãy ID theo trang. Chênh lệch bằng 0 trên từng hàng.

| Ca | Hợp lệ | Tính tay | SQL | HTTP/JSON | Vue |
|---|---:|---|---|---|---|
| MA2 | 1 | 2/200000/50000/150000 | 2/200000/50000/150000 | 2/200000/50000/150000 | [2/200000/50000/150000](A-two.png) |
| MB2, MBSame sau khi A thêm 21 | 1 | 2/240000/40000/200000 | 2/240000/40000/200000 | 2/240000/40000/200000 | [2/240000/40000/200000](B-two.png) |
| MA4, MB4 chỉ hủy | 0 | 1/0/0/0 | 1/0/0/0 | 1/0/0/0 | 1/0/0/0 |
| MA0, MB0 không khớp | 0 | 0/0/0/0 | 0/0/0/0 | 0/0/0/0 | 0/0/0/0 |
| MAP10, MAP20 | 22 | 23/2300000/50000/2250000 | 23/2300000/50000/2250000 | 23/2300000/50000/2250000 | [23/2300000/50000/2250000](A-last.png) |
| MBP10, MBP20 | 22 | 23/1920000/40000/1880000 | 23/1920000/40000/1880000 | 23/1920000/40000/1880000 | [23/1920000/40000/1880000](B-last.png) |
| MAS12 | 22 | 22/2300000/50000/2250000 | 22/2300000/50000/2250000 | 22/2300000/50000/2250000 | 22/2300000/50000/2250000 |
| MBS12 | 22 | 22/1920000/40000/1880000 | 22/1920000/40000/1880000 | 22/1920000/40000/1880000 | 22/1920000/40000/1880000 |
| MAS1 | 21 | 21/2100000/0/2100000 | 21/2100000/0/2100000 | 21/2100000/0/2100000 | 21/2100000/0/2100000 |
| MBS1 | 21 | 21/1680000/0/1680000 | 21/1680000/0/1680000 | 21/1680000/0/1680000 | 21/1680000/0/1680000 |

- **U5 A**, KH00001 ID 49. DH000001 ID 97 = 2 × 100.000, DH000002 ID 98 hủy 90.000. DH000003–23 ID 101–121 mỗi đơn 100.000. Trang cuối 101, 98, 97.
- **U6 B**, KH00001 ID 50. Cùng mã đơn, ID 99 = 3 × 80.000, ID 100 hủy 90.000. DH000003–23 ID 122–142 mỗi đơn 80.000. Trang cuối 122, 100, 99.
- Cả hai tập đặt 26/12, tạo 27/12. Các dòng tạo bằng fixture riêng trong [money.cjs](../../../tests/no40/money.cjs). Duyệt 10+10+3 và 20+3 đủ 23 ID không lặp. MAAND/MBAND ghép hai trạng thái, cùng ngày, mã và `!%_` chỉ còn ID 97/99. MA69/MB69 đối chiếu No6 và cả sáu thẻ No9 ở tập hai dòng. [MAFull/MBFull](recheck.txt) bỏ lọc và so tổng trọn đời của 23 dòng ở No11 → No9 → No6 với SQL và HTTP trước mọi chỉnh sửa. Không dùng tổng trọn đời để so bộ lọc con.
- [OrderModel](../../../final-api/app/model/order.php) dùng chung `$from` và tham số cho tổng và trang trong một giao dịch REPEATABLE READ, JOIN cả chủ và ID, sắp ngày đặt và ID giảm dần. [SQL độc lập](reconcile.sql) xếp hạng bằng ROW_NUMBER, tìm chuỗi bằng LOCATE, tách lịch sử khỏi tổng đơn. No11 35–41 thử ngày một đầu, đảo, không khớp, AND. Mốc 60 giữ chính xác 9.990.998.990.009.001 đồng. Kiểm nhất quán hai lượt đọc bằng rà mã và so kết quả, chưa chèn một giao dịch xen giữa chính hai SELECT.

## KT-06 · Một lượt thật từ No7 đến No11

U9, KH00001 ID 55, DH000001 ID 143. [J1–J8](acceptance.txt) ghi giờ server và từng lần F5. Lead và đơn được tạo trên Vue. Thời điểm chuyển đổi **27/12/2026 21:22:45** không đổi sau sửa, hủy và xóa. Thao tác validate không ghi. Giảm đơn giá còn 25.000 rồi 20.000 để tổng bằng rồi thấp hơn 50.000 đã thu đều trả 422, DB giữ nguyên.

| Ca | Vue và HTTP | Đối chiếu SQL với thẻ và danh sách |
|---|---|---|
| J1 | [Lead mới](lead.png), POST 201, tìm và mở chi tiết | Loại 1, chưa có đơn/lịch sử, converted_at và hẹn NULL |
| J2 | [Tạo đơn](partial.png) 201 | 1 hợp lệ, 200.000 / 50.000 / 150.000, loại 2 |
| J3 | [Sửa thu](edited.png) 200 | 1 hợp lệ, 200.000 / 75.000 / 125.000, giữ chủ, mã, ID, created |
| J-cancel, J+A/B/C, J-C | Hủy 0 POST. [Nhập lùi C](care-addC.png) | B#56, A#55, C#57. Hẹn B đỏ đến 23:59:59 hôm nay, No6 lọc được. Xóa C giữ B |
| J+D, J-D, J-B | [D#58 không hẹn](care-addD.png), [sau xóa B](care-removeB.png) | NULL → B → A, bốn thẻ đơn/tiền không đổi |
| J+E, J-E, J-A | E#59 trùng giây A, hủy xóa rồi xác nhận, [xóa hết](care-removeA.png) | ID lớn hơn lên trước. Hủy không ghi. Rỗng, hẹn NULL |
| J8a, J8b | [Hủy đơn](cancelled.png) → xóa khách 409 → [xóa đơn](deleted.png) | 1 rồi 0 dòng, 0 hợp lệ, tiền đều 0. No6 dùng “—” cho doanh thu 0. Loại 2 |

## KT-01/02 và KT-05 · Phạm vi giao nhau

- [P-status, P-guest/admin/logout, P-1/25 và P-lock](acceptance.txt) kiểm 8 GET nghiệp vụ, ghi chăm sóc, vai trò ngược ở No2, khách 1 và 25, đơn 1 và 49, lịch sử 1/25 và 3/27 của khách khác. Đổi cả ID và tham số chủ. Đọc/sửa/xóa ngoài chủ 404, chọn khách sai khi tạo/sửa đơn 422. Không có API sửa lịch sử trong BB. Thiếu/sai CSRF 403, SQL không đổi. Kiểm JSON `success/code/message/data/errors`, không có chi tiết lỗi nội bộ trên các phản hồi đã thử.
- Khi khóa U7 qua No2, trạng thái và phiên bản từ 1/0 thành 2/1. Sau mở lại 1/1. Đọc khi khóa và đọc lần đầu sau mở bằng hai phiên cũ đều 403 `session_required`, GET phiên 401. Phiên mới 200. Admin vào CRM nhận 403 `wrong_role`. `session_marker` của bảng với CSRF hợp lệ nhưng khác phiên trả 409, không ghi. [Hồi quy](regression.txt) 61–81 No11 kiểm đổi tài khoản khi còn GET, cùng tên, sai marker, mất mạng và xác nhận xóa. Lỗi GET sau xóa chỉ thử lại GET.
- [No12/13](regression.txt) 1–73 và 74–132 là hai đoạn của cùng lượt, đoạn sau có cả ca chung. Kiểm ngày thật, tên 200/201, ghi chú 1.000/1.001, số lượng 1–100.000, đơn giá 0–1 tỉ, số lẻ, trần 999.999.999.999, thu một phần và đổi trạng thái. Chủ, mã và tổng từ client không thay dữ liệu server. Hai phiên ở hai PHP cùng tạo DH000052 và DH000053, quan sát SLEEP và FOR UPDATE. Đơn hủy đầu không chuyển Lead. Bỏ hủy hoặc chuyển đơn hợp lệ sang Lead khác ghi đúng khách, lỗi ghi hoặc chuyển đổi rollback. Sửa sau xác nhận bị 409. Lấy lại biên nhận khi mất phản hồi hoặc đổi CSRF không tạo đơn thứ hai.
- [C-input/rollback/lost/parallel](acceptance.txt) kiểm 5 hình thức cùng J, 7 lỗi 422 theo trường, Unicode 1.000/1.001, hẹn không sau lần chăm sóc và thời gian tương lai. Trên Vue, để trống báo tại ô, ép nội dung dài khi POST trả 422 vào đúng ô và DB rỗng. Hai lỗi cập nhật hẹn có chủ đích trả 500, không ghi dở. Hai phiên đồng thời thêm lịch sử, hẹn theo lần mới nhất kể cả NULL. Xóa khôi phục hẹn trước. Mất phản hồi POST và DELETE sau khi ghi không tự phát lại.
- Rà mã [chăm sóc](../../../final-api/app/model/customer_activity.php), [biểu mẫu](../../../final-api/app/controller/order-form.php), [kiểm đầu vào](../../../final-api/app/controller/order-input.php), [No11](../../../final-api/app/controller/orders.php) và [client](../../../final-frontend/src/services/api.js). Controller lấy chủ từ phiên đang hoạt động qua `require_user_auth`. PDO ràng buộc tham số và khóa trong giao dịch ghi. `form_id` giữ biên nhận theo phiên, No13 gắn thêm chủ và ID đơn.

## No13 và hai tab

**Bản sửa local trên `6475721` · 27/12/2026** · [Log trước và sau](no13-fix.txt) · [Ảnh cảnh báo](order-conflict.png) · [Ca hai tab](../../../tests/no40/money.cjs) · [Ca chuyển Lead và rollback](../../../tests/no37.cjs)

| Bước trên đơn 97 | Kết quả |
|---|---|
| Mở hai tab cùng thấy 50.000 đ, xác nhận 60.000 và 70.000 | SQL vẫn 50.000 đ |
| Tab 1 cập nhật | HTTP 200, SQL 60.000 đ |
| Tab 2 cập nhật từ bản cũ | HTTP 409 `order_changed`. SQL giữ nguyên toàn bộ dòng. Tổng A đã thu 60.000 đ, còn nợ 2.240.000 đ. Tổng B không đổi |
| Đọc cảnh báo trên tab 2 | Vue giữ bản xác nhận 70.000 đ ở chế độ chỉ đọc, ẩn nút cập nhật. Sao chép phần cần giữ trước khi tải lại |
| Chọn **Tải bản mới nhất** | Biểu mẫu mới có 60.000 đ. Nhập lại 70.000 đ và xác nhận lại mới lưu được. HTTP 200, F5 cả hai tab thấy 70.000 đ |
| Mất mạng khi tải lại sau 409 | Bản nháp 70.000 đ vẫn hiện, SQL giữ nguyên. Thử tải lại thành công nhận 60.000 đ |
| [Edit-parallel](final-check.txt) · hai phiên cùng chủ sửa riêng ghi chú đơn 97 | Mỗi phiên mở và xác nhận trước khi ghi. Hai PHP trên 18351/18352 cùng gửi cập nhật. Quan sát SLEEP và FOR UPDATE chồng thời gian. Đúng một 200 và một 409 order_changed. DB giữ ghi chú từ yêu cầu thành công và 70.000 đ đã thu |
| Dùng biểu mẫu cũ để đổi sang Lead khác | HTTP 409, đơn và Lead giữ nguyên. Mở lại, ép lỗi chuyển Lead trả 500 và rollback. Gỡ lỗi, thử lại thành công |

[PHP](../../../final-api/app/controller/order-form.php) lưu dữ liệu gốc theo từng biểu mẫu sửa trong phiên. [OrderModel](../../../final-api/app/model/order.php) so dữ liệu gốc với dòng vừa đọc bằng `FOR UPDATE` trong cùng giao dịch trước khi cập nhật đơn và chuyển Lead. Biểu mẫu mở trước khi triển khai thiếu bản gốc cũng phải tải lại. Bản #73 chỉ so giá trị và bỏ sót trường hợp dữ liệu trở về y hệt ban đầu. Nháp ngày 28/12 đã khắc phục bằng [migration 040 cho DB cũ](../../../database/README.md#no13).

[Vue](../../../final-frontend/src/components/OrderCreate.vue) chỉ xử lý riêng lỗi `order_changed`. Gửi lại cùng biểu mẫu đã lưu với cùng nội dung vẫn trả biên nhận cũ, không ghi lần hai. Xem ca 109 và 132 trong [log sau sửa](no13-fix.txt).

**Lịch sử** · [Đặc tả No13](../../requirements/No3_quan_ly_khach_hang_crm.md#no13user-đơn-hàng--sửa) và [#37](https://github.com/ngynneyu/team_19_no_3/issues/37) chưa yêu cầu chặn hai biểu mẫu khác nhau. [Review #64](https://github.com/ngynneyu/team_19_no_3/pull/64#pullrequestreview-6513648908) từng ghi nhận lần lưu sau ghi đè, không chặn ghép. Review đã chuyển sang DISMISSED. [Bằng chứng cũ](recheck.txt) ghi nhận 200/200 trên main. Theo yêu cầu bổ sung của người dùng, Uyên đã chặn ghi đè trong nháp #40. Chờ Hưng review thay đổi này.

## Sai lệch và phần còn mở

| Mã / nền | Cách tái hiện và mong đợi | Thực tế và tác động | Chủ, xử lý, kiểm lại |
|---|---|---|---|
| Edit-tabs · `6475721` | Hai tab cùng sửa đơn, phải giữ lần lưu đầu khi bản sau đã cũ | Trước sửa cả hai trả 200, mất dữ liệu lần đầu | Uyên sửa PHP/Vue local, [kiểm lại 200/409](no13-fix.txt), chưa PR |
| SQL-40 · nháp trên `6475721` | SOURCE với biến từ khóa có collation mặc định client, mong KH00001 trả 4 dòng | MariaDB 1267 khi LOCATE so với cột unicode_ci, chặn đối soát | Uyên sửa CONVERT/COLLATE trong [SQL](reconcile.sql) ngày 27/12, DB3 và toàn bộ M/S đạt. Local, chưa PR |
| RUN-40 · cùng nháp | Chạy bộ mới từ đầu, đợi đúng thao tác và DOM | Trong lúc xây runner có lượt thiếu module/tham số, bắt nhầm validate 200 trước create 201 và yêu cầu No6 hiển thị 0 đ sai đặc tả. Chỉ ảnh hưởng phép thử | Uyên bổ sung module và đầu vào, chờ đúng phản hồi, so số 0 ở API và “—” trên Vue. Chạy mới 69/69, chưa PR |
| A/B/C · quy ước | No8 đổi loại khi đã có đơn, hai lần chăm sóc cùng giây | Xem B8 và J+E ở trên | Vinh và Uyên trao đổi với Hưng trước lượt chung 02/01 |
| A · lịch sử #56 | Tab đang đăng nhập cục bộ, trả 401 cũ sau thông báo Admin mới | [Ghi nhận trước đây](../no9-ui-regression-20261223.md), chưa kết luận lại đúng biến thể Admin này | Hưng rà phiên chung trên SHA chốt. No11 61–81 và No12/13 119–132 kiểm các biến thể khác |

Chưa thấy lỗi ứng dụng thuộc C còn tái hiện trong phạm vi đã chạy. Bản sửa đầu đã ghép qua #73. Nháp sau review vẫn ở local, dữ liệu mẫu giữ nguyên. Mất cookie được mô phỏng trong trình duyệt, không chờ bộ dọn phiên theo thời gian. KT-03, hai thư thật, review chéo trên bản chốt, kết quả hai máy còn lại và nộp bài thuộc phần chung.
