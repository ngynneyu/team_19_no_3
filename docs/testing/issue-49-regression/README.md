# Hồi quy toàn hệ thống T2–T5 · CV-T5-04

**Biên bản gửi Uyên review** · **Người chạy** Vinh (B) · **Ngày** 02/01/2027 (+07). [Issue #49](https://github.com/ngynneyu/team_19_no_3/issues/49)

**SHA nền** [`bd5b78ae7b7787cb6b8057ff044834c1e3639c70`](https://github.com/ngynneyu/team_19_no_3/commit/bd5b78ae7b7787cb6b8057ff044834c1e3639c70) · Clone sạch tại commit ghép #81. Các phụ thuộc #40, #46, #47 và #48 đã đóng. #50 đã ghép trước mốc này. CI trên SHA nền đạt 5/5. Các lượt chạy lại có sửa test được ghi riêng bên dưới. [CI main](https://github.com/ngynneyu/team_19_no_3/actions/runs/53299577000)

[Kết quả trích từ các lượt chạy](results.txt) · [Tiêu chí kiểm thử](../testing.md) · [Đặc tả CRM](../../requirements/No3_quan_ly_khach_hang_crm.md) · [Kế hoạch checkpoint](../../planning/checkpoint-plan.md)

## Thiết lập và dữ liệu

- Windows, PHP 8.6.0, Node 26.14.0, Vue 3.5.47, Playwright 1.66.1. Hai bản trình duyệt đã dùng là Chrome 159.0.8154.113 ở chế độ headless và Chromium headless shell 161.0.8219.4. Các runner nghiệp vụ dùng MariaDB 10.4.32 thử riêng. CI chạy trên MySQL 8.4.
- Các lượt No5, Home và No14 dùng `127.0.0.1:5173` cho Vue, `127.0.0.1:8000` cho PHP, No5 thêm worker 8001. NO40 và No11 dùng Vue 18173 và PHP 18351/18352. Lượt No12/13 cuối dùng cổng Vue mặc định 5173 và PHP 18351/18352. Bộ #50 dùng trang `http://127.0.0.1:18560/main/` và API `http://127.0.0.1:18550/app/controller/`.
- Mỗi runner tạo datadir và schema thử trên loopback, đối chiếu dấu giữa CLI và PHP trước khi chạy, giữ `@@foreign_key_checks=1` và múi giờ SQL `+07:00`. Bộ No5 kiểm cả hai PHP worker. Nạp 01 → 02 → test 02 → 03 → test 03 → test 04 ở lượt NO40 và #50. Mốc seed là 1 Admin, 4 User, 48 khách, 96 đơn, 48 lịch sử. Thêm fixture theo lượt rồi dọn riêng. #50 và NO40 xác nhận về đúng mốc trước khi hủy DB. [Hướng dẫn SQL](../../../database/README.md)
- U1 và U2 ở hai phiên độc lập, cùng mã `KH00001` với ID khách lần lượt là 1 và 25. Mỗi chủ có 48 đơn với 36 đơn hợp lệ. Cùng mã đơn `DH000002` có ID 2 và 50 ở hai chủ. Tập A/B thêm của #50 dùng cùng mã khách ở ID 49 và 50 với doanh thu và công nợ khác nhau. Có thêm phiên Admin và phiên khách chưa đăng nhập. Chỉ dùng dữ liệu giả lập.

## Bảng nghiệm thu KT-01 đến KT-08

Các dòng kiểm trực tiếp do Vinh chạy trên bản tích hợp. Cột đối chiếu ghi kết quả trước/sau hoặc truy vấn được runner sử dụng. Chi tiết request nằm trong các tệp test liên kết bên dưới.

| Mã · Issue | Dữ liệu và thao tác Vue / HTTP | Mong đợi | Thực tế và đối chiếu DB | Kết quả |
|---|---|---|---|---|
| KT-01 · #6, #7, #31, #48 | Đăng nhập Admin và User, mở hai Home, F5, logout. Giữ phản hồi Home của U1 khi tab kia chuyển U2. Thử khách, Admin và User bị khóa qua API CRM. | Phiên hết hạn trả 401. Nghiệp vụ thiếu phiên hoặc sai vai trò trả 403 với đúng lý do. Không thấy dữ liệu cũ sau đổi tài khoản. | Hai Home đúng vai. Hai luồng giữ phản hồi thật 200/403 đều chỉ hiện bảng U2 sau chuyển. Logout trả 401 tại `session.php`. Khóa User đổi `session_version` 0 → 1 và phiên cũ vẫn bị từ chối sau mở khóa. DB CRM của U1/U2 giữ nguyên. | Đạt · T2, No48 28–31 và 37–51, #50 33–37 |
| KT-02 · #8, #9, #32–39, #46–48 | Hai User cùng mã, mở No6/9/11/13, thay ID khách/đơn/lịch sử của chủ kia khi đọc, sửa, xóa và chọn khách tạo đơn. Gửi sai CSRF và trường chủ giả. Thử xem Hồ sơ đúng phiên, Báo cáo, top 5 và Home khi đổi User. | ID khác chủ như không tồn tại. Chọn khách khác chủ trả lỗi trường. Mọi tập, tổng và top theo chủ. Văn bản do User nhập hiển thị an toàn. | GET và request ghi chéo trả 404, chọn khách khác chủ 422, thiếu/sai CSRF 403. API hồ sơ dùng phiên và bỏ qua email/ID giả. So `SELECT * ... WHERE user_id IN (1,2) ORDER BY id` trên khách, đơn, chăm sóc trước/sau. Báo cáo và Home đổi theo U2, dữ liệu HTML thử hiển thị dạng văn bản. | Đạt · #50 4–7, 23 và 31–38, NO40 P-1/P-25, No5 5–6 và 11, No48 32–36 |
| KT-03 · #28–31, #46 | Đăng ký → liên kết kích hoạt → đăng nhập. Kiểm token sai/hết hạn/dùng lại, lần quên thứ sáu, lỗi SMTP kích hoạt/reset, hai Admin reset cùng lúc. Dùng mật khẩu Admin cấp để đổi ở No5. | Một lần kích hoạt và một thư reset đồng thời. Quên mật khẩu chỉ ghi cờ. Lỗi gửi giữ DB đúng trạng thái. Đổi mật khẩu giữ User hiện tại và thu hồi phiên cũ. | CI cùng SHA kiểm No3 90, No4 53, quên mật khẩu 90 và No2 123 phép kiểm. Lần 6 trong cửa sổ 10 phút trả 429. Đăng ký lỗi gửi dọn User/ảnh, reset lỗi giữ hash và cờ. No5 so `status`, hash và `session_version` trong bộ nhớ, đổi ID phiên và đăng nhập lại bằng mật khẩu mới. Hai ca COMMIT và ca hai worker cũng đạt. | Đạt SMTP nội bộ trên SHA này · CI Integration, No5 2–4 và 19–34. Hai thư ngoài được đối chiếu từ mốc T4 bên dưới |
| KT-04 · #31, #32, #36 | Hai định dạng điện thoại, email hoa/thường, hai người sở hữu cùng liên hệ. Thử xóa User có khách, khách còn đơn hủy, khách chỉ có lịch sử. | Trùng chỉ chặn trong cùng chủ. Khách còn đơn bị chặn kể cả hủy. Lịch sử và khách được xóa cùng giao dịch khi hợp lệ. | HTTP 422 khi liên hệ trùng trong chủ, hai chủ cùng lưu được (201), SQL lưu liên hệ chuẩn. Hai ca ràng buộc trả 409, khách chỉ có lịch sử trả 200 và SQL còn 0 khách/0 lịch sử của ca đó. | Đạt · NO40 B7-contact/B6-delete/P-lock/J8a, #50 39–45 |
| KT-05 · #32, #33, #35, #37 | Dùng hai phiên và hai PHP worker tạo khách/đơn đồng thời. Sửa `total_amount` trên request, thử thu một phần bằng 0/bằng tổng, làm lỗi ghi và thử hủy/xóa sau chuyển loại. | Mã sinh khác nhau. PHP tính lại, sai biên trả 422. Rollback giữ dữ liệu. Hủy/xóa giữ mốc chuyển đổi. | Hai POST tạo khách 201 sinh hai mã khác nhau. Hai đơn `DH000001`/`DH000002` được lưu, mỗi đơn 200.000 đ và thu 50.000 đ. SQL giữ tổng 400.000/100.000. Bộ No12/13 kiểm bỏ qua thành tiền client, lỗi ghi rollback và chỉ một lần chuyển Lead. Hai tab sửa cùng đơn nhận 200/409. | Đạt · #50 39–45, NO40 B7-parallel/Edit-tabs/J8, No12/13 |
| KT-06 · #34, #38, #48, #50 | Ghi A/B, thêm C lùi ngày, xóa lần mới nhất, ghi lần mới bỏ hẹn rồi xóa. Đọc No9 và Home sau từng lần. | Mốc theo bản ghi chăm sóc mới nhất, xóa thì khôi phục mốc kế tiếp. Tiền giữ nguyên. | No9/Home và SQL khớp qua 10 lần chuyển trạng thái. Thêm lùi ngày giữ lịch B, xóa lần mới khôi phục đúng, xóa hết về `NULL`. Bộ #50 giữ 500.000 doanh thu, 350.000 đã thu và 150.000 còn nợ ở cả chuỗi. | Đạt · NO40 J+A–J-A, No48 14–23, #50 46–56 |
| KT-07 · #38, #39, #47, #48, #50 | Đối chiếu các tập có trên 10 đơn ở 10/20 dòng, tháng trống, top 5, vừa 24/vượt 25 tháng, một đơn còn nợ ngoài kỳ. | Tổng toàn bộ tập đã lọc, bỏ đơn hủy khi tính tiền, tháng trống bằng 0. Công nợ theo trạng thái hiện tại. | U1/U2 cùng tổng seed 9.360.000/3.960.000/5.400.000 đ nhưng No14 trả đúng ID top của từng chủ. Tập A2x có 500.000 doanh thu, 350.000 đã thu và 230.000 nợ (gồm 80.000 ngoài kỳ). Sau thu đủ trong kỳ, doanh thu giữ 500.000 và nợ còn 80.000. Kỳ 24 tháng trả 200, kỳ quá 24 trả 422. | Đạt · NO40 MA/MB, No11 87 ca, No14 58 nhóm, #50 8–26 và 38 |
| KT-08 · #48, #50 | Hẹn hôm qua, đầu/cuối hôm nay, ngày mai ở múi giờ Việt Nam và Los Angeles. Tạo tập 12 khách/12 đơn, mở hai liên kết **Xem tất cả** bằng UI. | Chỉ hôm qua/hôm nay đến hạn, mỗi bảng tối đa 10 dòng, tổng đúng cả tập. No6 và No11 nhận bộ lọc ngay lần tải đầu. | Cả hai múi giờ cho 3 đến hạn/1 quá hạn. Tập lớn hiện 10 + 10 dòng, tổng nợ 1.500.000 đ dù 10 dòng đầu cộng 1.250.000 đ. No6 nhận `needs_care=1`, No11 nhận trạng thái 1+2. Sau xóa một đơn, còn 11 đơn và nợ 1.350.000 đ. | Đạt · No48 5–13, #50 28–30 |

Nguồn SQL đối chiếu độc lập và các bước ghi thử dùng lại từ repo. Kết quả log chỉ ghi ID/dữ liệu giả lập. [SQL 05](../../../database/tests/05_reconcile.sql) · [API và kiểm trước/sau](../../../tests/no50/write.cjs) · [Đối chiếu Vue](../../../tests/no50/vue.cjs) · [Luồng No6–9 và chăm sóc](../../../tests/no40/journey.cjs)

## Kết quả chạy và cách tái hiện

| Bộ chạy | Kết quả trên máy Vinh | Phạm vi SHA |
|---|---|---|
| T2 và đối soát tích hợp #50 | T2 **5/5**, #50 **60/60**, SQL **3/3**, 57 cột, 19 lỗi ràng buộc dự kiến. Migrations 031/040 giữ dữ liệu cũ, về mốc seed sau dọn. | `bd5b78a` |
| NO40 và No11 | NO40 **74/74**, No11 **87/87**. | `bd5b78a` với cổng Vue thử 18173 trong bản sao runner và CORS thử |
| No5 | **81/81** nhóm, **62/62** tổ hợp, gồm hai tình huống chưa xác nhận được COMMIT và ca hai PHP worker. | `bd5b78a` |
| No14 | **58/58** nhóm, có số tiền lớn, so tỷ lệ và các mốc tháng. | `bd5b78a` |
| No12/13 và Nhắc việc | No12/13 **132/132**, Home **51/51**, T2 trong lượt Home **5/5**. | `bd5b78a` + hai sửa đổi trong test của bản nháp |
| Tĩnh và build | `php -l` **62/62**, helper **116/116**, `customer_activity.php`, `customer_activity_model.php` và `report.php` đều thoát 0. Node **412/412**, build Vue đạt. Hai tệp test sửa qua `node --check`. | `bd5b78a`, kiểm thêm cú pháp hai tệp test của bản nháp |

Từ clone đã checkout SHA trên, dùng PHP và Node đúng phiên bản, cổng thử trống rồi chạy tuần tự. Chép đúng hai bản sửa test từ nháp nếu tái hiện lượt chạy cuối của No12/13 và Home.

```powershell
npm.cmd ci --prefix final-frontend
npm.cmd ci --prefix tests
npm.cmd --prefix tests exec -- playwright install chromium --only-shell
php tests/php/helpers.php
node tests/no50.cjs --integrated --upgrade --checks --t2
node tests/no46.cjs
node tests/no47.cjs
node tests/no48.cjs --t2
$env:NO35_IPV4 = '1'
$env:NO40 = '1'
node tests/no35.cjs
Remove-Item Env:NO40
$env:NO37 = '1'
node tests/no35.cjs
Remove-Item Env:NO37
$env:NO39 = '1'
node tests/no35.cjs
Remove-Item Env:NO39, Env:NO35_IPV4
```

Các runner `no35`, `no46`, `no47` và `no48` hỗ trợ `PW_EXECUTABLE_PATH`. `no50` cần Playwright Chromium phù hợp và gọi PowerShell từ runner. Lượt Vinh dùng một preload ngoài repo để chạy Chrome headless và gọi Windows PowerShell thay cho `pwsh` ở các bước npm. Riêng NO40/No11 đổi cổng Vue trong runner và CORS bản sao PHP để chạy song song với No5. Bản test và cấu hình sản phẩm đã checkout dùng nguyên SHA, trừ hai sửa đổi test ghi rõ ở bảng. Có thể dùng PowerShell 7 và cổng mặc định khi chạy tuần tự. [Kết quả từng bộ](results.txt)

## Sai lệch và lượt chạy lại

| Mục | Tái hiện và ảnh hưởng | Phân loại và xử lý | Người theo dõi · Hạn · PR | Xác nhận |
|---|---|---|---|---|
| #49-01 · Home → Hồ sơ | Chạy `node tests/no48.cjs` sau khi ghép #81. Lượt nền dừng sau ca 35 vì ca 36 vẫn chờ `.menu-grid` tại `#profile`. Điều này ngắt bộ thử chuyển tab và phiên Home. | Kỳ vọng runner cũ sau khi ghép No5. Ca nay kiểm tên và email của User hiện tại trên Hồ sơ, giữ kiểm tra không có bảng/call Nhắc việc. | Vinh · trước 08/01/2027 · nhánh `feature/49-t5-regression`, PR chờ duyệt | `bd5b78a` + sửa test, No48 **51/51**, T2 **5/5** |
| #49-02 · Hồi quy No12/13 | Sau biên nhận, test bấm về Home rồi mở ngay form mới khi mới thấy `#home`. Lượt nền có lần chờ `#customer_id` hết hạn. Lượt chẩn đoán chạy qua, lỗi phụ thuộc thời điểm điều hướng. | Runner thiếu đồng bộ với render. Thêm chờ tiêu đề **Trang chủ Nhân viên** sau `waitForURL` trước vòng kế tiếp. | Vinh · trước 08/01/2027 · nhánh `feature/49-t5-regression`, PR chờ duyệt | `bd5b78a` + sửa test, No12/13 **132/132** với Chromium 161 |

Lượt #50 đầu thiếu Chromium headless của Playwright 1.66.1. Sau khi cài shell đúng bản và chạy lại cùng lựa chọn `--integrated --upgrade --checks --t2`, cả T2 lẫn #50 đều đạt. Một lượt khởi tạo DB No48 khi chạy song song dừng ở `mysql_install_db.exe`. Lượt khởi tạo tiếp theo thành công và No48 đạt 51/51. Các lượt dừng đã dọn phiên thử. Hai mục ở bảng trên thuộc runner. Qua phạm vi đã chạy, chưa phát hiện lỗi ứng dụng chặn BB.

## Hồ sơ review chéo và xác nhận

| Thành viên | Phần việc và bằng chứng review đã có | Xác nhận cho #49 |
|---|---|---|
| Hưng (A) · No1–5 | Vinh đã duyệt [phiên #21](https://github.com/ngynneyu/team_19_no_3/pull/21#pullrequestreview-6333617033), [Home và logout #24](https://github.com/ngynneyu/team_19_no_3/pull/24#pullrequestreview-6351684645), [No3 #57](https://github.com/ngynneyu/team_19_no_3/pull/57#pullrequestreview-6445440759), [No2 #70](https://github.com/ngynneyu/team_19_no_3/pull/70#pullrequestreview-6519484562) và [No5 #81](https://github.com/ngynneyu/team_19_no_3/pull/81#pullrequestreview-6590089340). Review cũ của Vinh trên [#58](https://github.com/ngynneyu/team_19_no_3/pull/58#pullrequestreview-6481642116) đã hủy. Uyên duyệt [#58](https://github.com/ngynneyu/team_19_no_3/pull/58#pullrequestreview-6489666143) và [No4 #66](https://github.com/ngynneyu/team_19_no_3/pull/66#pullrequestreview-6513833520). Vinh kiểm lại No1–5 trên SHA chung bằng CI và No5. | Chờ Hưng xác nhận bảng phần A và kết quả review phần C trên #49. |
| Vinh (B) · No6–9 | Uyên đã duyệt [No7 #59](https://github.com/ngynneyu/team_19_no_3/pull/59#pullrequestreview-6457810249), [No8 #62](https://github.com/ngynneyu/team_19_no_3/pull/62#pullrequestreview-6489810430), [No6 #67](https://github.com/ngynneyu/team_19_no_3/pull/67#pullrequestreview-6509939423), [No9 #69](https://github.com/ngynneyu/team_19_no_3/pull/69#pullrequestreview-6515476322) và [hồ sơ T4 #75](https://github.com/ngynneyu/team_19_no_3/pull/75#pullrequestreview-6532449637). | Vinh chạy phần B và tổng hợp KT-01–08 ở trên. Chờ Uyên review PR tổng hợp. |
| Uyên (C) · Chăm sóc, đơn, Báo cáo, Nhắc việc | Hưng đã duyệt [chăm sóc #56](https://github.com/ngynneyu/team_19_no_3/pull/56#pullrequestreview-6472780876), [No13 #64](https://github.com/ngynneyu/team_19_no_3/pull/64#pullrequestreview-6559027778), [No11 #72](https://github.com/ngynneyu/team_19_no_3/pull/72#pullrequestreview-6520602765), [No14 #78](https://github.com/ngynneyu/team_19_no_3/pull/78#pullrequestreview-6559321412), [Home #79](https://github.com/ngynneyu/team_19_no_3/pull/79#pullrequestreview-6558894229), [SQL #80](https://github.com/ngynneyu/team_19_no_3/pull/80#pullrequestreview-6589105972). Hưng [rà lại #61/#64](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8147308145) sau các review cũ bị hủy. | Chờ Uyên xác nhận phần C và review bản tổng hợp Vinh. Dữ liệu đối soát #50 đã chạy lại trên máy Vinh. |

Hai thư Gmail ngoài đã được Uyên xác nhận ở lượt T4 ngày 30/12/2026 trên `18cb892`, gồm kích hoạt và cấp lại mật khẩu. Vinh đối chiếu nhật ký đã che dữ liệu. Lượt `bd5b78a` dùng SMTP cục bộ. No5 kiểm riêng đăng nhập bằng mật khẩu No2 cấp. [Biên bản Gmail](../issue-40-uyen/t4-3012.md#kt-03--gmail-ngoài) · [Nhật ký đã lược dữ liệu](../issue-40-uyen/gmail-3012.txt)

## Bàn giao và ca còn chờ

- Bảng KT-01–KT-08, kết quả giữa ba mảng, xác minh DB thử và nhật ký lỗi runner đã có trong hồ sơ này. Giữ checklist chung ở trạng thái chờ cho đến khi Uyên review bản tổng hợp, Hưng và Uyên xác nhận phần mình và PR được ghép. Diễn tập ba máy thuộc [#51](https://github.com/ngynneyu/team_19_no_3/issues/51).
- Hai thư ở hộp thư ngoài được đối chiếu từ biên bản T4. Chưa có lượt gửi lại thư ra ngoài từ máy Vinh trên `bd5b78a`. Máy Hưng và máy Uyên chưa có xác nhận riêng trên SHA này tại #49.
- Các mục NC #41–#45 nằm ngoài lượt BB này. Khi có NC ghép sau, chạy lại luồng chịu ảnh hưởng và ghi riêng trong hồ sơ cuối #52.
