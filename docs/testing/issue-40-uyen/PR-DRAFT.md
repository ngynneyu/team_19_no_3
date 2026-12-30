# T4 · Ổn định checkbox No11 và J8b, thống nhất ngày đặt

Refs #40 · [Bình luận của Hưng](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8156058260)

**SHA đã kiểm** [`acc2dcfeb149f122aaa3bd4b89c446309109e875`](https://github.com/ngynneyu/team_19_no_3/commit/acc2dcfeb149f122aaa3bd4b89c446309109e875) · **Người review** Hưng (theo phân công, chờ xác nhận).

**Môi trường** PHP 8.6.0 / MariaDB 10.4.32 / Node 26.14.0 / Vue 3.5.47. Trình duyệt `http://127.0.0.1:5173/` · API ghép T2 `http://127.0.0.1:8000/app/controller/`, NO37/40 `http://127.0.0.1:18351/app/controller/`. [Chuẩn bị dữ liệu, chạy, dọn và kết quả](no11-2912.md).

| Ca | Dữ liệu và bước thực hiện | Mong đợi | Thực tế trên Vue, HTTP và DB | Kết quả và minh chứng |
|---|---|---|---|---|
| No11 · KT-07 | Nhấn giữa từng checkbox ở 375 và 1440 px. Đo trước và trong lúc giữ chuột, nhả rồi bỏ chọn. | Giữ 17×17 px và vị trí ngang, nhận thao tác trực tiếp. | Trước sửa trên Chromium 149, ô đầu tăng từ 17×17 lên 28×20 khi nhấn, padding 9px 13px và viền 1px. Ô đầu vẫn nhận click trong lượt đo. Sau sửa, cả bốn ô giữ 17×17, padding và viền 0. Phép đo không ghi DB. NO39 đối chiếu kết quả lọc với HTTP và SQL. | [375 px](no11-boxes-375.png) · [1440 px](no11-boxes-1440.png) · [Kiểm trực tiếp](../../../tests/no39.cjs) |
| J8b · KT-06 | Hủy hộp thoại xóa rồi xác nhận xóa đơn hủy cuối cùng DH000001. Làm chậm GET sau DELETE thêm 1.200 ms trong lượt riêng. | Hủy không gửi DELETE. Xác nhận gửi đúng một lần, đợi danh sách mới trước khi về Home. | Trước sửa, bảng có 0 dòng khi chưa có thông báo và chưa có số kết quả. Sau sửa, DELETE 200 → GET 200, total = 0, đúng thông báo theo mã đơn và số kết quả 0. SQL khớp No6/9/11, giữ mốc chuyển đổi. | [Sau xóa](no11-after-delete.png) · [J8b](../../../tests/no40/journey.cjs) |
| No11 · 503 và thử lại | Chủ 7 có 8 đơn. Giả lập GET 503, kiểm phiên và nhập nháp trước khi thử lại. | Chỉ hiện lỗi danh sách sau khi phiên được xác minh. Giữ bộ lọc cũ. | GET 503 → phiên 200 cùng mã → đúng nút Thử lại No11 → GET 200. Vue, HTTP và SQL đều có 8 đơn với tổng 800.000 đ, còn nợ 800.000 đ. Không thêm CSRF hay DELETE. | [Đối chứng và lệnh](no11-2912.md#ca-503-trên-5173) · [Log mốc 52–56](no11-2912.txt) |
| No11 · Ngày đặt từ / đến | Nhập một đầu, hai đầu và cùng ngày. Chọn 29-02-2024, nhập 29-02-2025, sai mẫu và khoảng đảo. | Hiện dd-mm-yyyy. Ngày sai phải báo lỗi và không GET. | Ngày 02-03-2025 lọc từ được 3 đơn, đến được 12. Khoảng 01-03-2025 đến 02-03-2025 được 12 đơn. HTTP và SQL dùng ISO. Hai ngày sai và khoảng đảo bị chặn. | [375 px](no11-dates-375.png) · [1440 px](no11-dates-1440.png) · NO39 mốc 35–41 |
| No9/11/12/13 · Ngày đặt | Kiểm ngày mặc định khi tạo, sửa thành hôm qua, xác nhận, quay lại rồi lưu. So bảng đơn với API. | Nhập, xác nhận và xem cùng dd-mm-yyyy, giữ lịch và ngày gốc. | No12 lấy ngày từ server, No13 chặn ngày không tồn tại, xem trước đúng ngày, lưu ISO. No11 và No9 so từng ô ngày với dữ liệu API. | [No12](../../../tests/no35.cjs) · [No13](../../../tests/no37.cjs) · [Nhập](no13-date-form.png) · [Xác nhận](no13-date-preview.png) · [No9](../../../tests/no40/money.cjs) |
| KT-01 | Đăng nhập Admin và hai User, mở Home, No6, No11, F5 và logout. | Đúng vai trò, không lộ dữ liệu sau logout. | Home riêng, No6/11 đúng chủ dù trùng KH00001. Logout rồi F5/Back về login, API thiếu phiên bị chặn, DB không đổi. | Đạt phần hồi quy [T2 và B9-route](no11-2912.txt). |
| KT-02 | Đổi ID khách, đơn, lịch sử giữa hai chủ, đổi tài khoản ở tab khác và khóa User. | Chặn truy cập chéo, bỏ phản hồi cũ. | GET khác chủ 404, chọn sai 422, sai quyền 403, phiên cũ 401/403. SQL không đổi khi bị từ chối, Vue chuyển đúng chủ. | Đạt [P-1, P-25, P-lock và No11](no11-2912.txt). |
| KT-03 | Kích hoạt, reset, cấp lại, lỗi gửi thư và hai Admin đồng thời. | Token và phiên đúng hạn, rollback khi gửi thất bại. | Không chạy lại nhóm tài khoản trong lượt này. Bằng chứng Mailpit cũ chỉ xác nhận thư nội bộ. | [Hồ sơ 28/12](integration-2812.txt). Hưng kiểm lại và xác nhận hai thư ngoài. |
| KT-04 | Nhập trùng email và điện thoại sau chuẩn hóa. Xóa User có khách, khách còn đơn hủy và khách chỉ có lịch sử. | Chặn trùng trong cùng User, cho phép khác chủ. Chặn xóa khi còn ràng buộc. | Trùng liên hệ trả 422. Hai chủ cùng tạo được KH00001 với 201. Xóa User có khách và khách còn đơn hủy trả 409. Xóa khách chỉ có lịch sử trả 200, SQL còn 0 khách và 0 lịch sử tương ứng. | Đạt [B7-contact, P-lock, J8a, B6-delete](no11-2912.txt). |
| KT-05 | Tạo đồng thời hai khách và hai đơn cùng chủ. Gửi thành tiền giả, thử biên thu một phần, tạo đơn cho Lead rồi hủy. | Mã không trùng, máy chủ tính lại tiền, chặn thu sai và giữ mốc chuyển đổi sau hủy. | Hai khách nhận 201 với KH00002 và KH00003. Hai đơn lưu riêng. SQL ghi 2 × 100.000 = 200.000 đ, thu 50.000 đ. Thu sai trả 422, Vue và SQL giữ mốc chuyển đổi sau hủy. | Đạt [B7-parallel, No12/13 mốc 61, 80, 88 và J2–J8a](no11-2912.txt). |
| KT-06 | Tạo Lead, đơn 2 × 100.000 đ, thu 50.000 đ rồi sửa thành 75.000 đ. Thêm hẹn, nhập lùi, xóa hẹn mới nhất và mở lại No9. | Khôi phục hẹn cũ và giữ chuyển đổi khi hủy, xóa đơn. | Tạo 201, sửa 200. Nợ 150.000 → 125.000 đ. Vue sau F5 và SQL khớp, xóa hẹn E khôi phục hẹn A. | Đạt [J1–J8b](no11-2912.txt). |
| KT-07 · No11 | Thêm đơn hủy cùng kỳ, tăng lên 23 đơn, lọc, đổi trang 10/20 và so No6/9. | Tổng theo bộ lọc, không cộng tiền đơn hủy. | SQL = HTTP = Vue. Hai dòng có một đơn hợp lệ, doanh thu/thu/nợ 200.000/50.000/150.000 đ. Toàn bộ 23 dòng có 22 đơn hợp lệ, doanh thu 2.300.000 đ. | Đạt [MA2, MAAND, MAFull](no11-2912.txt). |
| No13 · hai tab | Hai tab cùng mở, lưu 60.000 ở tab đầu, 70.000 ở tab cũ, tải lại rồi xác nhận. | Không ghi đè âm thầm. | 200 rồi 409 order_changed, SQL giữ 60.000. Sau tải lại và xác nhận mới, 200 và cả hai tab F5 thấy 70.000. | Đạt tự động [Edit-tabs](no11-2912.txt). Hưng kiểm tay trên máy riêng. |

**Kiểm thử** NO40 74/74, No12/13 132/132, No11 87/87, T2 5/5, Vue 322/322, build đạt. Hai lượt ghép liên tiếp sau sửa đều đạt trên Vue 5173 / API 8000. Đã tái hiện timeout cũ bằng cách giữ phản hồi kiểm tra phiên 5.250 ms. Hai lần lỗi ban đầu thiếu log mạng để xác định chính xác độ trễ. Xem [log](no11-2912.txt) và [kết quả theo bộ](no11-2912.md#kết-quả-và-phần-bàn-giao). Còn Hưng đối chiếu trên MySQL, kiểm tay No13, thư ngoài và chốt SHA cùng nhóm. Giữ issue mở.

---

## Lịch sử · Bốn góp ý No13 đã xử lý trong #74

Refs #40

**Issue** [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) · **SHA đã kiểm** `974a72fba6fb1a7ce3fbaf0f5be0edc0ca09657d` (SHA nền + bản sửa No13 local, chờ Hưng chốt) · **Người review** Hưng, chưa review bản nháp này

**Môi trường** PHP 8.6.0 / DB thử MariaDB 10.4.32 / Node 26.14.0 / Vue 3.5.47 / Windows / Chromium

**URL trình duyệt và API** `http://127.0.0.1:5173/` và `http://127.0.0.1:18351/app/controller/`, PHP thứ hai 18352, lượt T2 dùng 8000

**Cách chuẩn bị dữ liệu, chạy và dọn test** [Clone sạch, chạy từng lượt](README.md), [SQL mới hoặc nâng cấp](../../../database/README.md#bàn-giao-sql-ở-t4). Instance riêng 33355, FK bật, so dấu trước khi ghi. Seed T2 trước fixture. Dọn theo chủ thử, kiểm lại số dòng rồi hủy instance.

Codex kiểm local cho Uyên ngày 28/12/2026. [Góp ý của Hưng](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8147308145). Lượt này chạy NO40, No12/13, No11, T2, PHP và Vue. Ảnh và số liệu chi tiết từ 27/12 được giữ để đối chiếu. Bảng bám 4 việc, 7 điều kiện tích hợp và 3 điều kiện bằng chứng của issue. Kết quả của một máy không thay phê duyệt của nhóm.

| Ca | Dữ liệu và bước thực hiện | Mong đợi | Thực tế trên Vue, HTTP và DB | Kết quả và minh chứng |
|---|---|---|---|---|
| 1 · Hưng/Vinh xác nhận | Hưng chốt main, tổng hợp A/B/C, demo No1–4 và mail | Hai thư thật, lỗi gửi, đủ PR và review | C chạy Home, logout, khóa/mở và ràng buộc No2. Hưng đã ghi nhận kiểm tự động trên main. Chưa đủ ba máy trên nháp | Chờ Hưng và Vinh · [P-lock](acceptance.txt) |
| 2 · Uyên kiểm chéo Vinh | No6–9, route và client, tìm một phần liên hệ | Đúng chủ, bộ lọc, 6 thẻ, liên kết và xóa | B 9/9, thêm 201, cập nhật 200, trùng 422, sai chủ 404, còn đơn 409 | [Đạt trên máy Uyên](VINH.md), Vinh ghi kết quả riêng |
| 3 · Uyên trực tiếp | SQL, BB No9, No11–13, chuyển Lead, kiểm tiền và hẹn | Đúng mốc và đúng quyền | No11 87/87, No12/13 132/132, C 4/4, J 16/16 | [Đạt local](RESULTS.md) · [Demo](DEMO.md) |
| 4 · Uyên trực tiếp | Clone sạch, SOURCE 01→02→test 02→03→test 03→04. Dựng riêng #4 rồi nâng cấp | FK 1, đúng seed và chỉ thêm phiên bản | 1/4/48/96/48. Hai DB đúng kiểu cột, 031 và 040 giữ toàn bộ dữ liệu cũ, edit_version 0 × 96 | [Đạt DB0–4](review-2812.txt) · [SQL](reconcile.sql) |
| 5 · KT-01/02 · Uyên trực tiếp và giao A/B | #10, 2 User, hai tab, đổi ID, mất phiên, khóa/mở | Home đúng vai, không lộ dữ liệu hoặc ghi chéo | T2 5/5. 401 phiên, 403 nghiệp vụ, 404 sai chủ, 422 chọn khách, 409 marker lệch. Hai phiên cũ bị thu hồi, phiên mới 200 | [P 7/7](acceptance.txt), [No11 61–81](regression.txt) |
| 6 · KT-03 · Hưng/Vinh xác nhận | Link sai, hết hạn, dùng lại, reset lặp, giới hạn phiên, hai Admin và lỗi gửi | Dọn đăng ký lỗi, giữ mật khẩu và cờ khi reset lỗi | [356/356 và hai thư Mailpit](integration-2812.txt) trên lượt #73 riêng | Hưng xác nhận thư ngoài, Vinh kiểm chéo |
| 7 · KT-04/05 · Uyên trực tiếp và kiểm chéo Vinh | Chuẩn hóa, hai phiên tạo đồng thời, giả tiền, biên thu, thử xóa | Không trùng mã, server tính lại, chặn sai quan hệ | KH00002/3, DH000052/53. Thu 0, bằng hoặc vượt tổng khi thu một phần bị chặn. 409 và 200 theo quan hệ. [No13 hai tab](RESULTS.md) lưu 60.000, bản cũ 70.000 bị chặn 409. Mất mạng giữ nháp, tải lại thấy 60.000. [Hai phiên sửa ghi chú](review-2812.txt) chỉ một lần ghi thành công. [409 khi validate](preview-conflict.png), A → B → A bị chặn dù cùng giây, 404 khi tải lại giữ nháp ở [bước nhập](deleted-conflict.png) và [bước xác nhận](deleted-confirmed.png) | [B7, B6, P-lock](VINH.md), [No12/13 sau sửa](review-2812.txt) đạt |
| 8 · KT-06 · Uyên trực tiếp | No7 → No6 → No9 → No12 → No13, A/B/C/D/E, hủy/xóa | 200.000 thu 50.000 rồi 75.000, một lần chuyển, khôi phục hẹn | Nợ 150.000 → 125.000. B,A,C → B,A → D,B,A. Xóa D rồi B trả A. Xóa hết hẹn NULL. Hủy và xóa giữ loại 2 | [J 16/16](RESULTS.md), chờ demo chung |
| 9 · KT-07 No11 · Uyên trực tiếp | Tập A/B cùng mã, 2 rồi 23 đơn, đổi 10/20, lọc | 22 đơn hợp lệ, tổng độc lập trang | A 2.300.000/50.000/2.250.000. B 1.920.000/40.000/1.880.000. Đủ ID và tiền | [M 29/29, S 2/2](recheck.txt) · [so ba lớp](RESULTS.md) |
| 10 · Cả nhóm | Đối chiếu PHP/Vue/SQL, checklist và lỗi trên main | Hồ sơ ghép đủ A/B/C | 12 PR chức năng đã ghép, #73 đã ghép, bốn góp ý xử lý local | [Danh sách lỗi và phạm vi](RESULTS.md), Hưng tổng hợp sau review |
| 11 · Cả nhóm | Vinh kiểm Hưng, Uyên kiểm Vinh, Hưng kiểm Uyên | Đủ ba máy, cùng SHA chốt, link main và hồ sơ | Uyên kiểm B trên bản nháp, chưa xác nhận hai vòng còn lại hoặc nộp | [Review B](VINH.md) · [Yêu cầu nộp](../../requirements/lecturer-note.md) |
| 12 · Uyên trực tiếp | Lint, PHP, npm ci, node test, build, CI, trình duyệt thật | Không lỗi | 50 tệp, 116+29+3 PHP, 320 Node, build đạt, main CI 5/5 | [Đạt local](review-2812.txt) · [CI main](https://github.com/ngynneyu/team_19_no_3/actions/runs/52218029672) |
| 13 · Uyên trực tiếp | Ghi phiên bản, giờ, ca, dữ liệu, ảnh, HTTP, SQL và lần chạy lại | Tái hiện được, che dữ liệu riêng | [Ảnh](DEMO.md), log chọn lọc, tệp chỉ đọc, ghi cả lỗi bộ kiểm tra đã sửa | [Đủ phần C để review](README.md) |
| 14 · Cả nhóm | Cập nhật PROGRESS, xác nhận ba người và bộ nộp | Có xác nhận trên SHA chốt | [PROGRESS](../../../PROGRESS.md) đã sửa local, ô chung để mở | Chờ cả ba xác nhận, Hưng quyết định đóng |

**Lệnh kiểm tra và số ca đạt/tổng** · [Log nháp sau sửa No13, NO40 74/74](review-2812.txt) · [PowerShell đầy đủ](README.md). `php -l` 50/50, `php tests/php/helpers.php` 116/116, hai suite chăm sóc 29/29 và 3/3. `npm ci`, `node --test --test-forbid-only "tests/**/*.test.js"` 320/320, `npm run build` đạt. `npm ci --prefix tests`, `node tests/no35.cjs` ba lượt với NO39+NO39_T2, NO37+NO35_IPV4 và NO40 như bảng. Các dòng có ca giao nhau.

**Phần chưa kiểm, lỗi còn lại và người xử lý** · [Theo dõi](RESULTS.md). Hưng đã rà #73, #61 và #64. Chờ Hưng kiểm bản sửa, đối chiếu hai tab, bổ sung hai thư ngoài và chốt SHA. Vinh kiểm No6–9 cùng phần A. Nhóm tổng hợp ba máy và demo trước khi đóng.

## Đoạn bàn giao để Hưng tổng hợp

Hưng ơi, Uyên đã xử lý cả bốn góp ý trên nền `974a72f`. Nhờ Hưng xem [bảng trước/sau](RESULTS.md), chú ý [040 cho DB cũ](../../../database/README.md#no13) và luồng 409 → tải lại → 404. [Log máy Uyên](review-2812.txt) có kết quả kiểm và danh sách tệp. SHA bản sửa được ghi trong mô tả PR. Nhờ Hưng chốt bản kiểm chung sau review và tổng hợp A/B/C.
