# Tiến độ nhóm 19 · Đề No.3 — Quản lý khách hàng (CRM)

**Cập nhật ngày 02/01/2027** · [Repository](https://github.com/ngynneyu/team_19_no_3) · Nhánh `main` · [Hướng dẫn chạy](README.md) · [Quy trình làm việc](CONTRIBUTING.md)

**Mốc tiếp theo là T4, ngày 03/01/2027.** Cả 11 issue T2 đã đóng. Đã đóng 13/13 issue T4 và 2/12 issue T5. Xem [bảng T4](#t4--03012027), [bảng T5](#t5--10012027) và [phần nâng cao](#7-phần-nâng-cao).

[Phân công](#2-phân-công-và-việc-chung) · [Lịch 5 tuần](#3-lịch-5-tuần) · [Hưng](#4-hưng--tài-khoản-và-phân-quyền) · [Vinh](#5-vinh--khách-hàng) · [Uyên](#6-uyên--chăm-sóc-đơn-hàng-báo-cáo-và-nhắc-việc) · [Nâng cao](#7-phần-nâng-cao) · [Checkpoint](#8-công-việc-và-hồ-sơ-từng-checkpoint) · [Kiểm thử](#9-sổ-kiểm-thử) · [Vướng mắc](#10-vướng-mắc-cần-theo-dõi)

## 1. Hiện trạng và cách cập nhật

| Mốc | Kết quả cần chứng minh | Trạng thái (cập nhật 31/12/2026) |
|---|---|---|
| [T2 · 20/12/2026](#t2--20122026) | Đăng nhập, đăng xuất, quyền, hai trang chủ và tìm kiếm khách hàng, đơn hàng bằng dữ liệu mẫu | [11/11 đã đóng](https://github.com/ngynneyu/team_19_no_3/milestone/1) · [#10](https://github.com/ngynneyu/team_19_no_3/issues/10) |
| [T4 · 03/01/2027](#t4--03012027) | Nghiệp vụ tài khoản và email thật, quản lý khách hàng, chăm sóc và đơn hàng đã tích hợp | [13/13 issue đã đóng](https://github.com/ngynneyu/team_19_no_3/milestone/2) · [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) đã đạt 14/14 mục. Đã hoàn thành phạm vi T4 |
| [T5 · 10/01/2027](#t5--10012027) | Hồ sơ, báo cáo, nhắc việc, kiểm thử toàn bộ phần bắt buộc và hồ sơ cuối kỳ | [7 BB và 5 NC đã giao](https://github.com/ngynneyu/team_19_no_3/milestone/3) · Đã đóng #47 và #48, còn 10 issue mở |

### Căn cứ nghiệm thu

- [Phân công chung và bảng No.3](docs/requirements/assigne_list.md) quy định phần bắt buộc (BB), nâng cao (NC), khối lượng, mốc nộp và review chéo. Xem phần chung ở dòng 1–54 và No.3 ở dòng 133–163.
- [Đặc tả CRM](docs/requirements/No3_quan_ly_khach_hang_crm.md) quy định dữ liệu, màn hình No1–No14, cách kiểm tra đầu vào và xử lý lỗi. [HTML](docs/requirements/No3_quan_ly_khach_hang_crm.html) minh họa giao diện. Các mục NC xuất hiện trong mẫu vẫn là tùy chọn.
- [Ghi chú giảng viên](docs/requirements/lecturer-note.md) bổ sung cách nộp, lịch vấn đáp dự kiến và yêu cầu mật khẩu. Ba mốc bắt buộc là **cuối tuần 2, 4 và 5**. Ngày trong bảng là lịch nhóm dự kiến theo giờ Việt Nam. Chưa có giờ nộp chính thức.

### Ghi nhận tiến độ

| Trạng thái | Khi nào dùng | Cách cập nhật |
|---|---|---|
| Sẵn sàng | Có thể bắt đầu phần việc đã xác định | Để ô trống và ghi người phụ trách |
| Chờ | Thiếu dữ liệu, quyết định hoặc phần tích hợp | Ghi rõ đang chờ ai, chờ gì và mốc cần có. Các phần độc lập vẫn làm song song |
| Đang làm | Đã bắt đầu triển khai hoặc kiểm tra | Đính kèm nhánh, issue hoặc PR nếu có và kết quả chạy gần nhất |
| Hoàn thành | Đã có bằng chứng đáp ứng điều kiện của mục đó | Đánh dấu `[x]`, ghi ngày, người kiểm tra và liên kết bằng chứng |

Mỗi chức năng BB phải chạy **Vue → PHP → DB**, kiểm tra quyền và dữ liệu đầu vào ở PHP, xử lý lỗi, được review và ghép vào `main`. Mỗi API nghiệp vụ lấy `user_id` từ session và kiểm tra chủ sở hữu khi đọc, ghi hoặc tổng hợp dữ liệu. Dữ liệu viết cứng trên Vue, kết quả build hoặc PR mới mở chưa chứng minh chức năng chạy đúng. Mục nộp bài cần bằng chứng đã nộp riêng.

## 2. Phân công và việc chung

Mỗi thành viên phụ trách trọn luồng DB → PHP → Vue, từ chuẩn bị SQL mẫu đến kiểm thử giao diện và API. Cột cuối cho biết **ai kiểm tra PR của người phụ trách**.

| Mảng | Thành viên · MSV | GitHub | Phạm vi | BB | NC | Người review |
|---|---|---|---|---:|---:|---|
| A | Trần Hoàng Quốc Hưng · 23001891 | [thqhpla15](https://github.com/thqhpla15) | No1–No5, hai trang chủ và batch tùy chọn | 10 | 1 | Vinh (B) |
| B | Vũ Khắc Huy Vinh · 23001956 | [huyvinh005](https://github.com/huyvinh005) | No6–No8, trang No9 và CSV tùy chọn ở No6, No10 | 8 | 4 | Uyên (C) |
| C | Nguyễn Tố Uyên · 23001952 | [ngynneyu](https://github.com/ngynneyu) | Chăm sóc ở No9, No11–No14 và nhắc việc trên Home User | 10 | 2 | Hưng (A) |
| **Tổng** | **3 thành viên** | | **No.3 CRM** | **28** | **7** | |

Đây là điểm khối lượng. No1, No6 và No11 được chia theo mốc để nghiệm thu từng phần, mỗi chức năng chỉ tính điểm một lần. Mỗi người review theo vòng **Hưng → Uyên, Vinh → Hưng, Uyên → Vinh**.

### Việc chung trước khi ghép chức năng

- [x] **CH-01 · Cả nhóm** — Chốt danh sách, mảng A/B/C và người review. [Bản phân công trên main](https://github.com/ngynneyu/team_19_no_3/commit/d8e0e0d6ea67ac59c117f60c39d3adafb55e36de).
- [x] **CH-02 · Hưng điều phối** — [#3 đã đóng](https://github.com/ngynneyu/team_19_no_3/issues/3). Nhóm đã đối chiếu quyền làm việc trên repo và [kết quả môi trường ba máy](https://github.com/ngynneyu/team_19_no_3/issues/3#issuecomment-7652488915), gồm PHP 8.6.0, Vue 3.5.47, Node 26.14.0 và kết nối PDO. [Hưng xác nhận CH-02](https://github.com/ngynneyu/team_19_no_3/issues/3#issuecomment-7665580759).
- [x] **CH-03 · Uyên tổng hợp SQL** — Hưng chuẩn bị `admins`, `users` ở [#11](https://github.com/ngynneyu/team_19_no_3/issues/11). Vinh chuẩn bị `customers` ở [#12](https://github.com/ngynneyu/team_19_no_3/issues/12). Uyên chuẩn bị `customer_activities`, `orders` ở [#13](https://github.com/ngynneyu/team_19_no_3/issues/13) và tổng hợp ở [#4](https://github.com/ngynneyu/team_19_no_3/issues/4). Cả ba thử tạo DB mới, nạp dữ liệu và chạy độc lập theo [thiết kế dữ liệu](docs/design/database.md). [Kết quả tích hợp](database/04_integration.md) đã đạt trên hai hệ quản trị cùng máy, [Hưng và Vinh đã xác nhận chạy độc lập](https://github.com/ngynneyu/team_19_no_3/pull/19).
- [ ] **CH-04 · Hưng và Vinh** — [API T2](docs/design/api-t2.md) đã ghép ở [#5](https://github.com/ngynneyu/team_19_no_3/issues/5) và [#6](https://github.com/ngynneyu/team_19_no_3/issues/6). T4 tiếp tục chốt URL, phương thức, cookie phiên, JSON, lỗi theo trường và phân trang. Kiểm phân trang 10/20 tại [#31](https://github.com/ngynneyu/team_19_no_3/issues/31), [#36](https://github.com/ngynneyu/team_19_no_3/issues/36) và [#39](https://github.com/ngynneyu/team_19_no_3/issues/39).
- [x] **CH-05 · Vinh bàn giao cho Uyên** — Chuẩn bị khách mẫu của từng user trước khi tạo đơn. Thử hai user có cùng mã khách để kiểm tra quan hệ giữa khách, đơn và lịch sử chăm sóc. Đã kiểm tra [KH00001 của hai chủ](database/04_integration.md) ngày 13/12/2026.

**Dữ liệu mẫu đề xuất theo đề** gồm một admin, ít nhất hai user hoạt động, mỗi user vài chục khách và đơn trải trên 12 tháng. Bổ sung ca chưa kích hoạt, bị khóa, Lead chưa có đơn, đơn đủ bốn trạng thái và hẹn hôm nay/quá hạn để có dữ liệu thử. Chỉ dùng thông tin giả lập.

### Tệp và vị trí ghép chung

| Phần | Người phụ trách | Bàn giao |
|---|---|---|
| `app/common/session.php` | Hưng | T2 · Kiểm tra vai trò, trạng thái và trả `user_id` từ session cho B/C |
| Header Vue và hai Home | Hưng | T2 · Tên, avatar, giờ đăng nhập, menu và logout theo vai trò. T5 · Ghép hồ sơ và nhắc việc |
| `src/services/api.js` | Vinh | T2 · Gửi phiên đăng nhập, đọc JSON và chuyển lỗi từ API về biểu mẫu |
| `mail.php` và upload avatar | Hưng | T4 · Thư kích hoạt [#28](https://github.com/ngynneyu/team_19_no_3/issues/28), reset [#31](https://github.com/ngynneyu/team_19_no_3/issues/31) và kiểm tra ảnh. T5 · Dùng lại upload cho hồ sơ |
| No9 · Chi tiết khách | Vinh làm trang, Uyên làm lịch sử | T4 · [#34](https://github.com/ngynneyu/team_19_no_3/issues/34) → [#38](https://github.com/ngynneyu/team_19_no_3/issues/38). Chốt tên tệp và vị trí component. Sau thêm/xóa chăm sóc, làm mới lịch sử, lần gần nhất và hẹn tiếp theo |
| Home User · Nhắc việc | Uyên làm khối, Hưng ghép trang | T5 · Mở đúng khách, đơn hoặc danh sách đã lọc khi bấm liên kết |

Dùng lại bộ khung giảng viên gồm [PDO](final-api/app/common/db.php), [JSON và CORS](final-api/app/common/api.php), [kiểm tra đầu vào và phân trang](final-api/app/controller/common.php) cùng [Controller](final-api/app/controller/announcement.php) và [Model mẫu](final-api/app/model/announcement.php). Giữ nguyên các phần này. `announcement` chỉ minh họa cách tổ chức API.

## 3. Lịch 5 tuần

Các mốc cộng dồn. T2 chiếm khoảng 20% khối lượng, T4 thêm 55% và T5 hoàn tất 25% còn lại. Mỗi lần tích hợp đều chạy lại các chức năng đã đến hạn.

| Tuần | Hưng · A | Vinh · B | Uyên · C | Đầu ra dự kiến |
|---|---|---|---|---|
| 1 · 07–13/12 | Kiểm tra môi trường, thống nhất dữ liệu đăng nhập | Chốt cách gọi API và bảng khách | Thống nhất quan hệ khách, đơn và chăm sóc | Phân công, cấu trúc dữ liệu, cách ghép các mảng |
| 2 · 14–20/12 | Đăng nhập, quyền, hai Home, logout | Tìm khách cơ bản | Ghép SQL, tìm đơn cơ bản | 18/12 ghép, 19/12 demo thử, **20/12 nộp T2** |
| 3 · 21–27/12 | Đăng ký, kích hoạt, yêu cầu quên mật khẩu | Thêm và sửa khách | Lịch sử chăm sóc, tạo đơn và chuyển Lead | Chạy thử email, trùng dữ liệu và giao dịch |
| 4 · 28/12–03/01 | Quản lý user, reset và gửi mail thật | Bộ lọc, số liệu, xóa và chi tiết khách | Sửa, lọc, xóa đơn và dòng tổng | 01/01 ghép, 02/01 kiểm tra, **03/01 nộp T4** |
| 5 · 04–10/01 | Hồ sơ, ghép Home và tổng hợp hồ sơ nộp | Kiểm thử, README và chạy từ bản clone mới | Báo cáo, nhắc việc và đối chiếu SQL | 08/01 kiểm thử, 09/01 diễn tập, **10/01 nộp T5** |

Dự kiến vấn đáp **sáng 14/01/2027 tại phòng máy**. Mỗi người chuẩn bị giải thích đường đi của dữ liệu, quy tắc nghiệp vụ và kết quả review mảng mình phụ trách. Giờ và phòng cụ thể chờ giảng viên thông báo.

## 4. Hưng — Tài khoản và phân quyền

**A · 10 BB · Vinh review.** No1 có tổng 3 điểm cho cả T2 và T4. No2, No3, No4, No5 lần lượt có 2, 2, 1, 2 điểm.

### T2 · No1 với tài khoản mẫu

- [x] [#6](https://github.com/ngynneyu/team_19_no_3/issues/6) [#7](https://github.com/ngynneyu/team_19_no_3/issues/7) **A-BB-01 · Đăng nhập, quyền và đăng xuất** — Hoàn tất cả ba kiểm tra dưới đây.
  - [x] Tra `users.email` trước. Chỉ tra `admins.login_id` đang hoạt động khi không tìm thấy user. Sai mật khẩu user thì dừng. Phân biệt tài khoản chưa kích hoạt, đang hoạt động và bị khóa sau khi mật khẩu đúng.
  - [x] Tách session admin/user, đổi ID phiên khi đăng nhập và cập nhật `last_login` của user. Mỗi request kiểm tra lại trạng thái user. Khóa giữa phiên thì lần gọi tiếp theo phải mất quyền.
  - [x] Hiện đúng hai trang chủ, menu và thông tin đăng nhập. Admin chỉ quản lý user. Sau logout, mở lại URL hoặc gọi API cần đăng nhập phải bị chặn.

### T4 · Tài khoản và email thật

- [x] [#30](https://github.com/ngynneyu/team_19_no_3/issues/30) **A-BB-02 · No1 · Quên mật khẩu** — Chỉ ghi `reset_requested` và thời điểm cho user hoạt động. Yêu cầu lặp vẫn chỉ có một cờ. Trả cùng thông báo cho email tồn tại và không tồn tại. Chặn quá 5 lần trong 10 phút trên cùng phiên. Chưa gửi thư ở bước này. **Kiểm thử local (23/12/2026):** PR [#58](https://github.com/ngynneyu/team_19_no_3/pull/58) (`feature/t4-issue-30-forgot-password`) đã sửa theo review: ẩn chi tiết lỗi 5xx bằng thông báo chung tiếng Việt, bỏ chặn 422 với email hợp lệ dài >100 ký tự (bỏ qua ghi DB, vẫn tính giới hạn và trả 200 đồng nhất), xóa form đăng nhập khi đổi phiên qua `storage`, đồng bộ CSS sau #60 và dọn test; local `npm test` (185/185 pass), `npm run build` OK, `php -l` và kiểm tra PHP không cần DB OK.
- [x] [#31](https://github.com/ngynneyu/team_19_no_3/issues/31) **A-BB-03 · No2 · Quản lý user** — Tìm theo email hoặc tên, trạng thái và cờ reset. Phân trang 10/20. Khóa hoặc mở đúng trạng thái. Chặn xóa user đã có khách. Nếu được xóa thì dọn avatar. [PR #70](https://github.com/ngynneyu/team_19_no_3/pull/70) · [Kiểm thử và migration](docs/testing/issue-31-no2.md).
  - [x] Admin chỉ reset khi còn yêu cầu. Tạo mật khẩu ngẫu nhiên 10 ký tự gồm chữ hoa, chữ thường và số. Gửi thư thật, lưu mật khẩu đã băm và xóa cờ khi thành công. Thử xử lý trùng và lỗi gửi để kiểm tra rollback.
- [x] [#28](https://github.com/ngynneyu/team_19_no_3/issues/28) **A-BB-04 · No3 · Đăng ký** — Nhập → xác nhận → hoàn tất. Kiểm email, tên, mật khẩu 8–32 ký tự có chữ và số, xác nhận mật khẩu và avatar tùy chọn. Kiểm cả đuôi lẫn MIME của JPG/JPEG/PNG/GIF, tối đa 2 MB.
  - [x] Email trùng phải báo lỗi, trừ tài khoản chưa kích hoạt quá một ngày được dọn cùng ảnh cũ để đăng ký lại. Gửi email kích hoạt thật. Nếu gửi lỗi, xóa bản ghi vừa tạo, ghi log và báo lỗi phù hợp.
- [x] [#29](https://github.com/ngynneyu/team_19_no_3/issues/29) **A-BB-05 · No4 · Kích hoạt** — Dùng liên kết trong thư, kiểm hạn 24 giờ. Thành công thì đổi trạng thái, xóa token và hạn dùng. Thử token sai, đã dùng và hết hạn.

### T5 · Hồ sơ

Hưng ghép cập nhật hồ sơ [#46](https://github.com/ngynneyu/team_19_no_3/issues/46) vào header và tích hợp khối nhắc việc [#48](https://github.com/ngynneyu/team_19_no_3/issues/48) do Uyên phụ trách trên Home User. Dùng lại phần tải ảnh của No3.

- [ ] [#46](https://github.com/ngynneyu/team_19_no_3/issues/46) **A-BB-06 · No5** — Chỉ sửa tài khoản trong phiên, giữ nguyên email. Đổi tên và avatar, giữ ảnh cũ nếu không chọn ảnh, cập nhật header. Khi đổi mật khẩu phải kiểm mật khẩu hiện tại, mật khẩu mới khác mật khẩu cũ, xác nhận trùng và đổi ID phiên sau thành công.

## 5. Vinh — Khách hàng

**B · 8 BB · Uyên review.** Mỗi màn hình No6–No9 của B có 2 điểm. No6 có hai lần nghiệm thu. Chỉ đánh dấu xong toàn bộ B-BB-01 khi đạt cả hai.

- [x] [#36](https://github.com/ngynneyu/team_19_no_3/issues/36) **B-BB-01 · No6 · Tìm kiếm và quản lý danh sách**
  - [x] **T2** — [Nghiệm thu No6](docs/testing/issue-10-vinh/README.md). Danh sách đọc từ DB theo user. Tìm gần đúng bằng mã, tên, email hoặc điện thoại. Thử từ khóa rỗng, không có kết quả và mã giống nhau ở hai tài khoản.
  - [x] **T4** — Lọc nhiều phân loại, khoảng ngày tạo, hẹn đến cuối hôm nay. Phân trang 10/20, hiển thị số đơn và doanh thu bỏ đơn hủy.
  - [x] **T4** — Xác nhận trước khi xóa. Chặn nếu có bất kỳ đơn nào, kể cả đơn hủy. Khi được phép, xóa khách và lịch sử chăm sóc trong cùng giao dịch.
  - [PR #67](https://github.com/ngynneyu/team_19_no_3/pull/67) · [Biên bản nghiệm thu No6 T4](docs/testing/issue-36-no6.md) · Đã ghép vào `main`.
- [x] [#32](https://github.com/ngynneyu/team_19_no_3/issues/32) **B-BB-02 · No7 · T4 · Thêm khách** — Kiểm tên, phân loại và ít nhất một liên hệ. Chuẩn hóa email về chữ thường, điện thoại còn 10–11 chữ số bắt đầu bằng 0, kiểm URL Facebook. Liên hệ trống lưu `NULL`.
  - [x] Nếu để trống mã, sinh `KH` + 5 chữ số theo user trong giao dịch. Kiểm tra trùng mã, email và điện thoại trong phạm vi user. Thử hai yêu cầu tạo đồng thời và hai user dùng cùng mã.
- [x] [#33](https://github.com/ngynneyu/team_19_no_3/issues/33) **B-BB-03 · No8 · T4 · Sửa khách** — Kiểm quyền khi tải và lưu. Mã bắt buộc theo bảng nhập liệu. Khi kiểm trùng, bỏ qua chính bản ghi đang sửa. Xử lý `converted_at` theo thay đổi phân loại và kiểm tra lại trước khi ghi.
  - [PR #62](https://github.com/ngynneyu/team_19_no_3/pull/62) · [Biên bản nghiệm thu No8](docs/testing/issue-33-no8.md) · Uyên đã approve và merge vào `main` ngày 24/12/2026 (`67d0039`). [Kiểm thử độc lập](docs/testing/issue-33-no8-review.md): HTTP/SQL 46/46, Chrome qua DB thật 11/11; CI xanh trên SHA `85332af`. Issue #33 đã đóng.
- [x] [#38](https://github.com/ngynneyu/team_19_no_3/issues/38) **B-BB-04 · No9 · T4 · Chi tiết khách** — Hiện thông tin và sáu thẻ gồm số đơn, doanh thu, đã thu, còn phải thu, lần chăm sóc gần nhất, hẹn tiếp theo. Bảng đơn xếp theo ngày đặt giảm dần. Cho sửa khách, mở đơn và tạo đơn với khách đã chọn.
  - [x] Ghép lịch sử do Uyên làm. Đối chiếu tiền với No11 và cập nhật hai thẻ chăm sóc sau khi thêm hoặc xóa lịch sử. ID của user khác xử lý như không tìm thấy.
  - **26/12/2026** — Uyên [đã duyệt](https://github.com/ngynneyu/team_19_no_3/pull/69#pullrequestreview-6515476322) và ghép [PR #69](https://github.com/ngynneyu/team_19_no_3/pull/69) vào `main` tại [`146e436`](https://github.com/ngynneyu/team_19_no_3/commit/146e436a60853674b7e38f39a1edf582e2300b64). [Biên bản nghiệm thu No9](docs/testing/issue-38-no9.md) · [CI trên main đạt 5/5](https://github.com/ngynneyu/team_19_no_3/actions/runs/51969429896). Issue #38 đã đóng.

No7 và No8 đều có bước nhập, xác nhận và hoàn tất. Khi quay lại sửa, giữ dữ liệu. PHP kiểm tra ở bước xác nhận và kiểm lại các điều kiện trước khi lưu.

## 6. Uyên — Chăm sóc, đơn hàng, báo cáo và nhắc việc

**C · 10 BB · Hưng review.** Cần `user_id` từ Hưng và khách mẫu từ Vinh. No11 tính 2 điểm cho cả T2 và T4. Các mục còn lại gồm No9 (1), No12 (2), No13 (2), No14 (2) và nhắc việc (1).

### T2 và T4 · Danh sách đơn hàng

- [x] [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) **C-BB-02 · No11 · Tìm kiếm, tổng tiền và xóa**
  - [x] **T2** — [#23](https://github.com/ngynneyu/team_19_no_3/pull/23) và [#24](https://github.com/ngynneyu/team_19_no_3/pull/24) đã ghép No11 vào Home User. [Đối chiếu SQL, API và Vue](docs/testing/issue-9-no11-t2.md) cho hai User, kết quả rỗng, thứ tự đơn, quyền và đăng xuất thật.
  - [x] **T4** — Bổ sung nhiều trạng thái thanh toán, ngày đặt từ/đến và phân trang 10/20. Tính doanh thu, đã thu, còn phải thu trên **toàn bộ kết quả sau lọc**, kể cả các trang chưa mở. Loại đơn hủy khỏi doanh thu.
  - [x] **T4** — Xác nhận trước khi xóa, kiểm tra đúng chủ tại PHP và tải lại tổng tiền. Xóa hoặc hủy đơn không tự đổi khách về Lead.
  - **27/12/2026 · Trước khi ghép** · [PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72) trên `feature/39-order-search`, nền `21b6074` sau #70. Đã sửa hai lỗi P3 về tên khách và tên sản phẩm chỉ có BOM, dùng chung hàm chờ phiên, bảng mã trạng thái và kiểm tra ID xóa No6/11. Kiểm thử local đạt [87/87 nhóm No11](docs/testing/issue-39-no11/README.md), frontend 320/320, helper 116/116, No6 34/34, No8 HTTP/SQL, No2 123/123, T2 5/5, No12/13 132/132. Xem [Checks của PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72/checks) cho SHA mới nhất.
  - **27/12/2026 · Đã ghép** [#72](https://github.com/ngynneyu/team_19_no_3/pull/72) tại `6475721`, [Hưng duyệt](https://github.com/ngynneyu/team_19_no_3/pull/72#pullrequestreview-6520602765). Codex kiểm local cho Uyên, [87/87 No11 và hai tập 23 đơn](docs/testing/issue-40-uyen/RESULTS.md).

### T4 · Chăm sóc, tạo và sửa đơn

- [x] [#34](https://github.com/ngynneyu/team_19_no_3/issues/34) **C-BB-01 · No9 · Lịch sử chăm sóc** — Hiện lịch sử mới nhất trước. Thêm bằng trang Vue riêng, chọn một trong năm hình thức, nhập nội dung tối đa 1.000 ký tự. Thời gian chăm sóc không ở tương lai. Hẹn tiếp theo có thể trống, nếu có phải sau thời gian chăm sóc.
  - **23/12 · Triển khai tại** [#56](https://github.com/ngynneyu/team_19_no_3/pull/56). Đã triển khai xem, thêm, xóa lịch sử và đồng bộ hẹn. [#60](https://github.com/ngynneyu/team_19_no_3/pull/60) đã ghép giao diện web và menu bên trái vào nhánh #56. Vinh ghép khối chăm sóc vào trang chi tiết ở [#38](https://github.com/ngynneyu/team_19_no_3/issues/38).
  - [x] Thêm/xóa và cập nhật `customers.next_contact_at` trong cùng giao dịch. Chỉ lần có `activity_at` mới nhất quyết định hẹn. Thử thêm lùi ngày, bỏ trống hẹn, xóa lần mới nhất và xóa lần cuối cùng.
  - **27/12/2026** · [#56](https://github.com/ngynneyu/team_19_no_3/pull/56) ghép `14da964`, [Hưng duyệt](https://github.com/ngynneyu/team_19_no_3/pull/56#pullrequestreview-6472780876). Codex kiểm local cho Uyên trên `6475721`, [4/4 ca chăm sóc và 16/16 mốc tích hợp](docs/testing/issue-40-uyen/acceptance.txt). Trùng giờ lấy ID lớn hơn.
- [x] [#35](https://github.com/ngynneyu/team_19_no_3/issues/35) **C-BB-03 · No12 · Tạo đơn** — Kiểm khách thuộc user, ngày đặt không sau hôm nay, mỗi đơn một sản phẩm hoặc dịch vụ nhập tự do. Số lượng nguyên từ 1 đến 100.000, đơn giá nguyên từ 0 đến 1.000.000.000 đồng. PHP tính lại thành tiền.
  - [x] Sinh mã `DH` + 6 chữ số theo user. Nếu khách là Lead và đơn không hủy, chuyển thành khách hàng và ghi `converted_at` trong cùng giao dịch với đơn.
  - [x] Ngày 24/12/2026, bộ kiểm thử tự động trên `1cb4cb7` đạt [73/73 ca No12](docs/testing/issue-35-no12/review-61.txt), 191/191 test Vue và [CI 2/2](https://github.com/ngynneyu/team_19_no_3/actions/runs/51510737922). [Hưng đã review bản trước](https://github.com/ngynneyu/team_19_no_3/pull/61#pullrequestreview-6490538817). Đã cập nhật liên kết và xử lý khôi phục nháp khi token hết hiệu lực.
  - [x] [PR #61](https://github.com/ngynneyu/team_19_no_3/pull/61) đã ghép vào `main` tại `323dce4`.
  - **27/12/2026** · Codex kiểm local cho Uyên trên `6475721`, [mốc 1–73 đạt](docs/testing/issue-40-uyen/regression.txt). [Review #61](https://github.com/ngynneyu/team_19_no_3/pull/61#pullrequestreview-6490538817) hiện `DISMISSED`. [Góp ý của Hưng](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8147308145) ngày 28/12 đã đối chiếu #61/#64.
- [x] [#37](https://github.com/ngynneyu/team_19_no_3/issues/37) **C-BB-04 · No13 · Sửa đơn** — Giữ mã, kiểm lại chủ đơn và khách, tính lại thành tiền và đã thu. Thử chuyển đơn hủy sang đơn hợp lệ của Lead, đổi số lượng và chuyển trạng thái thanh toán.
  - **CV-T4-11 · 26/12** — No12 và No13 dùng chung xử lý biểu mẫu. Sau khi mất phản hồi và xóa đơn, làm mới CSRF vẫn nhận đúng biên nhận khi gửi lại. Kiểm thử đạt [53/53 ca No13 và 79/79 ca No12](docs/testing/issue-37-no13/activation-return.txt) trên [836e411](https://github.com/ngynneyu/team_19_no_3/commit/836e41140a367afcbe19ca01495ee8559c1324f2). [PR #64](https://github.com/ngynneyu/team_19_no_3/pull/64) đã ghép tại `a976359`. [Review #64](https://github.com/ngynneyu/team_19_no_3/pull/64#pullrequestreview-6513648908) lần đầu có trạng thái `DISMISSED`.
  - **27/12/2026** · Codex kiểm local cho Uyên trên `6475721`, [mốc 74–132 đạt](docs/testing/issue-40-uyen/regression.txt).
  - **30/12/2026** · [Hưng duyệt #64](https://github.com/ngynneyu/team_19_no_3/pull/64#pullrequestreview-6559027778) sau lần review bị hủy. Bản sửa No13 trong #74 ([Hưng duyệt #74](https://github.com/ngynneyu/team_19_no_3/pull/74#pullrequestreview-6532971180)) đã ghép tại `9cf9fe8`. Kiểm tích hợp #40 đạt 132/132 ca No12 và No13, gồm kiểm soát xung đột khi sửa ở hai tab (200/409).

Cả No12 và No13 đi qua nhập → xác nhận → hoàn tất. PHP kiểm tra lại khi lưu theo bảng dưới. Số tiền dùng đơn vị đồng.

| Trạng thái | Giá trị `paid_amount` | Còn phải thu |
|---|---|---|
| 1 · Chưa thanh toán | 0 | Toàn bộ thành tiền |
| 2 · Thanh toán một phần | Số nguyên lớn hơn 0 và nhỏ hơn thành tiền | Thành tiền trừ đã thu |
| 3 · Đã thanh toán | Bằng thành tiền | 0 |
| 4 · Đã hủy | 0 | 0, loại khỏi doanh thu và danh sách nợ |

### T5 · Báo cáo và nhắc việc

- [x] [#47](https://github.com/ngynneyu/team_19_no_3/issues/47) **C-BB-05 · No14 · Báo cáo** — `GET report.php?from=Y-m&to=Y-m` trả JSON theo user. Mặc định 12 tháng tính cả tháng hiện tại. Chặn khoảng ngược, tháng tương lai và khoảng trên 24 tháng ở Vue và PHP.
  - [x] Đủ bảy thẻ gồm tổng khách, khách mới, tỷ lệ chuyển đổi, doanh thu, số đơn, giá trị đơn trung bình và còn phải thu. Dùng `order_date` cho doanh thu và số đơn. Nợ tính đến hiện tại cho trạng thái 1/2. So sánh đúng kỳ, hiển thị “—” khi kỳ gốc bằng 0 hoặc không có đơn để tính trung bình.
  - [x] Bảng theo tháng có đủ tháng, kể cả tháng không phát sinh. Giữ đúng tổng khách lũy kế. Top 5 khách theo doanh thu trong kỳ có liên kết chi tiết, số đơn, doanh thu và tỷ trọng.
  - **30/12/2026 · Đã kiểm tích hợp local** — `feature/47-report` trên `origin/main` `8bcdaf1`. #38, #39 và #40 đã đóng. Home User → Báo cáo → PHP → DB, lịch tiếng Việt, bảng MM-YYYY, 7 thẻ, top 5 mở No9. Đạt 56/56 PHP No14, 351/351 Node, build, 5/5 T2 và 45/45 nhóm No14 với No11 đã ghép. Hồi quy ngày 28/12 trên `974a72f` cho No11, No12/13 và #40 lần lượt 87/87, 132/132, 69/69. [Biên bản và 18 mục](docs/testing/issue-47-no14/README.md) · [Từng ca](docs/testing/issue-47-no14/PR-DRAFT.md) · [SQL](docs/testing/issue-47-no14/reconcile.sql).
  - **30/12/2026 · Kiểm tra trước khi ghép [PR #78](https://github.com/ngynneyu/team_19_no_3/pull/78) tại `030955d`** — Thẻ tiền giữ đủ số và ký hiệu đ trên một dòng. Bốn thẻ cuối chuyển từ 4 cột sang 2 rồi 1 theo chiều rộng. Đã chạy lại 351/351 Node, build, 5/5 T2 và 45/45 nhóm No14. [Ảnh và kiểm thử hiển thị](docs/testing/issue-47-no14/README.md#the-tien). Bản sửa đã vào main qua #78.
  - **30/12/2026 · Xử lý [review #78](docs/testing/issue-47-no14/README.md#review78)** — Lịch theo giờ Việt Nam, chiều so sánh trước làm tròn, tỷ lệ lớn giữ phần mười. Working tree trên `030955d`, PHP No14 71/71, Node 352/352, build đạt. SQL 3/3, T2 5/5, No14 58/58, No11 87/87, No12/13 132/132, #40 74/74. Mốc trước khi đồng bộ main.
  - **30/12/2026 · [Tích hợp sau #79](docs/testing/issue-47-no14/README.md#review78)** — Đã đồng bộ main `7d6117f` vào #47. Mã `e779146` đạt 370/370 Node, build, PHP No14 71/71, PHP Nhắc việc 9/9, Home 51/51 và Báo cáo 58/58. Hai bộ đều đạt SQL 3/3 và T2 5/5. Đã ghép [PR #78](https://github.com/ngynneyu/team_19_no_3/pull/78) tại `fb79289`.
  - **Quy ước sau [review](https://github.com/ngynneyu/team_19_no_3/pull/78#pullrequestreview-6559132318)** — Không có khách mới hoặc mẫu số tỷ trọng bằng 0 thì hiện “—”. Giữ số đã chuyển và đơn hợp lệ 0 đồng. Hòa doanh thu xếp ID tăng. Trung bình làm tròn đồng, tỷ lệ và tỷ trọng 1 chữ số thập phân. Tổng vượt ngưỡng an toàn JS dùng chuỗi chữ số.
- [x] [#48](https://github.com/ngynneyu/team_19_no_3/issues/48) **C-BB-06 · Home User · Nhắc việc** — Tóm tắt số khách cần chăm sóc, số quá hạn, số đơn nợ và tổng nợ. Lấy ngày theo giờ server `Asia/Ho_Chi_Minh`.
  - [x] Khách có hẹn đến cuối hôm nay xếp theo hẹn tăng dần. Đơn trạng thái 1/2 xếp theo ngày đặt tăng dần. Mỗi bảng tối đa 10 dòng, có thông báo rỗng, liên kết đến bản ghi và “Xem tất cả” mở đúng bộ lọc No6/No11.
  - **30/12/2026 · Đã ghép [PR #79](https://github.com/ngynneyu/team_19_no_3/pull/79) tại `7d6117f`.** Nhánh `feature/48-home-reminders` trên main `8bcdaf1` đã ghép No6/9/11/13 với Home User. [51/51 nhóm Vue → PHP → MariaDB, 337/337 test frontend](docs/testing/issue-48-home/acceptance.md#ket-qua).

- [ ] **CV-T5-05 · [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) · SQL và đối soát hai User** — Đang làm · [PR #80](https://github.com/ngynneyu/team_19_no_3/pull/80) [Hưng đã Approve](https://github.com/ngynneyu/team_19_no_3/pull/80#pullrequestreview-6588785733), đã xử lý hai góp ý kiểm thử, chờ ghép vào main. [CRM CI 5/5](https://github.com/ngynneyu/team_19_no_3/actions/runs/52741625739) tại [bf3a44b](https://github.com/ngynneyu/team_19_no_3/commit/bf3a44bd169258ec3539fa763a511082329b7369). Ngày 30/12/2026, Codex chạy cho Uyên trên `feature/50-sql-reconciliation`, nền `fb79289` đã ghép #40, #47 và #48. [SQL 05](database/tests/05_reconcile.sql) đạt 29/29 nhóm trên mỗi hệ. [Đối soát SQL, JSON và Vue](docs/testing/issue-50-sql/README.md) đạt 58/58 nhóm và T2 5/5 trên MariaDB 10.4 và MySQL 8.4, gồm nâng cấp từ T2, 57 cột và hai chủ trên cùng bản ứng dụng.

  - **02/01/2027 · Sửa sau review PR #80** · Thêm A2x-paid xác nhận thu nốt 150.000 thì doanh thu giữ 500.000, đã thu 500.000, nợ mọi ngày còn 80.000 và một đơn nợ. Khôi phục A2x để tiếp tục kiểm đổi tài khoản. Lỗi kiểm instance hoặc SHUTDOWN vẫn đi hết cleanup rồi trả lại lỗi gốc. [SQL 31/31](docs/testing/issue-50-sql/review-sql.txt) · [Tích hợp SQL/JSON/Vue 60/60, T2 5/5, Node 370/370 và build đạt](docs/testing/issue-50-sql/review-integrated.txt) · [Hai nhánh lỗi giả lập 2/2](docs/testing/issue-50-sql/review-cleanup.txt). Ngày chạy 02/01/2027, kỳ mặc định 02/2026–01/2027, A/B tháng 12/2026. Dọn đạt, seed trở lại 1/4/48/96/48. Lượt mới dùng MariaDB 10.4.32, chưa chạy lại MySQL 8.4 trên Windows. SHA cuối và CI được ghi trong mô tả PR #80.

## 7. Phần nâng cao

Cả 5 issue NC đã có người nhận. Chỉ triển khai khi BB của người phụ trách đã ghép vào `main` và nhóm đã xác nhận BB ổn định tại [#49](https://github.com/ngynneyu/team_19_no_3/issues/49). Mốc 10/01/2027 là ngày chốt T5. NC không chặn nộp BB tại [#52](https://github.com/ngynneyu/team_19_no_3/issues/52). Nếu bỏ qua, ghi “Không thực hiện” trong checklist cuối. Tổng tối đa 7 điểm khối lượng NC. Xem [bảng hạn và phụ thuộc](#nc-tùy-chọn-tại-t5).

- [ ] [#41](https://github.com/ngynneyu/team_19_no_3/issues/41) **A-NC-01 · Hưng · 1 điểm** — Batch PHP CLI chạy mỗi giờ, dọn user chưa kích hoạt quá một ngày, xóa avatar và ghi log. BB vẫn phải xử lý đăng ký lại khi tài khoản cũ đã quá hạn.
- [ ] [#42](https://github.com/ngynneyu/team_19_no_3/issues/42) **B-NC-01 · Vinh · 1 điểm** — No6 xuất CSV toàn bộ kết quả đúng bộ lọc, thứ tự và chủ sở hữu. UTF-8 có BOM, xử lý ô có nguy cơ CSV injection.
- [ ] [#43](https://github.com/ngynneyu/team_19_no_3/issues/43) **B-NC-02 · Vinh · 3 điểm** — No10 nhập CSV tối đa 2 MB và 1.000 dòng dữ liệu. Xem trước, báo lỗi theo dòng, phát hiện trùng trong tệp và DB của user, chọn bỏ qua/cập nhật. Ghi trong một giao dịch, rollback khi lỗi và thống kê kết quả.
- [ ] [#44](https://github.com/ngynneyu/team_19_no_3/issues/44) **C-NC-01 · Uyên · 1 điểm** — No9 thêm chăm sóc bằng popup, hiển thị lỗi theo trường và cập nhật tại chỗ. Phần BB dùng route Vue riêng.
- [ ] [#45](https://github.com/ngynneyu/team_19_no_3/issues/45) **C-NC-02 · Uyên · 1 điểm** — No14 vẽ bốn biểu đồ Chart.js 4 từ cùng dữ liệu báo cáo. Phần BB đã phải có thẻ, bảng tháng và top 5.

## 8. Công việc và hồ sơ từng checkpoint

Cột **Phụ thuộc để nghiệm thu** liệt kê các issue trực tiếp trong “Blocked by” trên GitHub, kể cả việc T2 đã đóng. Có thể chuẩn bị phần độc lập song song. Chỉ gỡ nhãn `blocked` khi tất cả việc tiên quyết đã đóng. Hạn tính theo giờ Việt Nam. Với việc ALL, cả ba cùng nhận và người chủ trì tổng hợp kết quả.

### T2 · 20/12/2026

T2 chỉ cần tài khoản mẫu, phân quyền, khung hai Home và hai danh sách tìm cơ bản. Đăng ký, kích hoạt, quên/reset và email thật đến hạn T4. Hồ sơ và nhắc việc đến hạn T5.

| Issue · Mã | Công việc | Người nhận | Hạn | Phụ thuộc để nghiệm thu |
|---|---|---|---|---|
| [#3](https://github.com/ngynneyu/team_19_no_3/issues/3) · CV-T2-01 | Môi trường và quyền | ALL · Hưng chủ trì | 13/12 | Đã đóng, [Hưng xác nhận CH-02](https://github.com/ngynneyu/team_19_no_3/issues/3#issuecomment-7665580759) |
| [#11](https://github.com/ngynneyu/team_19_no_3/issues/11) · CV-T2-09 | SQL admins, users và dữ liệu tài khoản | Hưng (A) | 13/12 | Xác minh cơ chế mật khẩu admin |
| [#12](https://github.com/ngynneyu/team_19_no_3/issues/12) · CV-T2-10 | SQL customers và dữ liệu khách | Vinh (B) | 13/12 | [#11](https://github.com/ngynneyu/team_19_no_3/issues/11) |
| [#13](https://github.com/ngynneyu/team_19_no_3/issues/13) · CV-T2-11 | SQL orders, customer_activities và dữ liệu mẫu | Uyên (C) | 14/12 | [#12](https://github.com/ngynneyu/team_19_no_3/issues/12) |
| [#4](https://github.com/ngynneyu/team_19_no_3/issues/4) · CV-T2-02 | Tổng hợp SQL, kiểm tra ràng buộc và hướng dẫn import | Uyên (C) | 14/12 | [#3](https://github.com/ngynneyu/team_19_no_3/issues/3), [#11](https://github.com/ngynneyu/team_19_no_3/issues/11), [#12](https://github.com/ngynneyu/team_19_no_3/issues/12), [#13](https://github.com/ngynneyu/team_19_no_3/issues/13) |
| [#5](https://github.com/ngynneyu/team_19_no_3/issues/5) · CV-T2-03 | Hợp đồng API và lớp gọi từ Vue | Vinh (B) | 13/12 | Sẵn sàng |
| [#6](https://github.com/ngynneyu/team_19_no_3/issues/6) · CV-T2-04 | Đăng nhập và quyền | Hưng (A) | 15/12 | [#4](https://github.com/ngynneyu/team_19_no_3/issues/4), [#5](https://github.com/ngynneyu/team_19_no_3/issues/5) |
| [#7](https://github.com/ngynneyu/team_19_no_3/issues/7) · CV-T2-05 | Hai Home và logout | Hưng (A) | 16/12 | [#6](https://github.com/ngynneyu/team_19_no_3/issues/6) |
| [#8](https://github.com/ngynneyu/team_19_no_3/issues/8) · CV-T2-06 | Tìm khách | Vinh (B) | 16/12 | [#4](https://github.com/ngynneyu/team_19_no_3/issues/4), [#5](https://github.com/ngynneyu/team_19_no_3/issues/5), [#6](https://github.com/ngynneyu/team_19_no_3/issues/6) |
| [#9](https://github.com/ngynneyu/team_19_no_3/issues/9) · CV-T2-07 | Tìm đơn | Uyên (C) | 17/12 | [#4](https://github.com/ngynneyu/team_19_no_3/issues/4), [#5](https://github.com/ngynneyu/team_19_no_3/issues/5), [#6](https://github.com/ngynneyu/team_19_no_3/issues/6) |
| [#10](https://github.com/ngynneyu/team_19_no_3/issues/10) · CV-T2-08 | Ghép, kiểm thử, demo và nộp T2 | ALL · Hưng chủ trì | 20/12 | Toàn bộ 10 issue trên |

#### Phụ thuộc khi ghép T2

```mermaid
flowchart TD
    A["#11 · Hưng · SQL tài khoản"] --> B["#12 · Vinh · SQL khách"]
    B --> C["#13 · Uyên · SQL đơn và chăm sóc"]
    A --> SQL["#4 · Uyên · Tổng hợp SQL"]
    B --> SQL
    C --> SQL
    ENV["#3 · ALL · Môi trường"] --> SQL
    SQL --> AUTH["#6 · Hưng · Đăng nhập và quyền"]
    API["#5 · Vinh · Lớp gọi API"] --> AUTH
    AUTH --> HOME["#7 · Hưng · Hai Home"]
    AUTH --> KH["#8 · Vinh · Tìm khách"]
    AUTH --> DH["#9 · Uyên · Tìm đơn"]
    SQL --> KH
    API --> KH
    SQL --> DH
    API --> DH
    ENV --> DEMO["#10 · ALL · Nghiệm thu"]
    A --> DEMO
    B --> DEMO
    C --> DEMO
    SQL --> DEMO
    API --> DEMO
    AUTH --> DEMO
    HOME --> DEMO
    KH --> DEMO
    DH --> DEMO
```

Quan hệ “Blocked by” đã thiết lập trên GitHub. Có thể chuẩn bị phần độc lập song song theo cấu trúc đã thống nhất. Nghiệm thu sau khi có dữ liệu và kết quả của các việc tiên quyết.

**Nghiệm thu và nộp lần đầu**

- [x] [#10](https://github.com/ngynneyu/team_19_no_3/issues/10) **T2-01 · Bản chạy và hồ sơ** — [Biên bản kiểm thử](docs/testing/issue-10-uyen/README.md). Nộp mã PHP + Vue, SQL tạo bảng và dữ liệu mẫu, bảng phân công. Hưng demo đăng nhập, quyền, hai Home và logout. Vinh tìm khách. Uyên nạp SQL và tìm đơn. Chạy lại với user thứ hai để kiểm tra danh sách riêng.
- [x] [#10](https://github.com/ngynneyu/team_19_no_3/issues/10) **T2-02 · Gửi cho giảng viên** — Nhóm gửi [https://github.com/ngynneyu/team_19_no_3](https://github.com/ngynneyu/team_19_no_3) và nhánh **`main`**, kiểm tra đường dẫn mở được và lưu bằng chứng đã gửi. Giữ nguyên link cho T4 và T5.

### T4 · 03/01/2027

**30/12/2026 · [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) · kiểm A/B/C** · Uyên kiểm trên một máy sau khi [#76](https://github.com/ngynneyu/team_19_no_3/pull/76) ghép vào [main f8ea8d9](https://github.com/ngynneyu/team_19_no_3/commit/f8ea8d9a636f2cad0dd14d3be91e643cc5d873cf). [Biên bản và log](docs/testing/issue-40-uyen/main-f8ea8d9.md) · [CI 5/5](https://github.com/ngynneyu/team_19_no_3/actions/runs/52671319372) · [Kiểm phần B](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8208792215).

- **A** · PHP 356/356, phiên 11/11, logout 6/6. Mailpit 2/2 trên main, [Gmail 2/2](docs/testing/issue-40-uyen/gmail-3012.txt) trên 18cb892 trước ghép, mã ứng dụng không đổi.
- **B và C** · No6–9 đạt, NO40 74/74, SQL 3/3, No12/13 132/132, T2 5/5, No11 87/87 sau kiểm lại. PHP lint 50/50, Node 322/322 và build đạt. 448 liên kết nội bộ đã kiểm.
- **Theo dõi** · Uyên ghi nhận timeout 6 giây khi chờ session.php ở ca giả lập 503, kiểm lại đạt với cùng timeout. Chưa rõ nguyên nhân, theo dõi trước 03/01. No8 đổi về Lead xóa converted_at. Cùng giây chăm sóc thì ID lớn hơn lên trước.
- **31/12/2026 · #40 đã đóng, đạt 14/14 mục** · [Hưng kiểm lại #61, #64 và góp ý #73](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8147308145). [Hưng duyệt #76](https://github.com/ngynneyu/team_19_no_3/pull/76#pullrequestreview-6559001185) và [Hưng duyệt #77](https://github.com/ngynneyu/team_19_no_3/pull/77#pullrequestreview-6558998067). Đã ghép #77 tại `8bcdaf1`. Phần trình bày email được người dùng xác nhận hoàn thành ngày 02/01/2027. Theo yêu cầu của người dùng, bỏ hai mục theo dõi demo chung và nộp hồ sơ khỏi checklist này; việc bỏ mục không xác nhận hai hoạt động đó đã diễn ra. [Quy định nhóm](CONTRIBUTING.md) · [Yêu cầu nộp](docs/requirements/lecturer-note.md).

**Lịch sử trước khi ghép #76**

**30/12 · #40 · Kiểm lại trên `18cb892`** · [Log](docs/testing/issue-40-uyen/t4-3012.txt) · PHP lint 50/50, tài khoản 356/356, Node 322/322, build đạt, NO40 74/74, No12/13 132/132 gồm hai đơn đồng thời DH000052 và DH000053. Đã bổ sung [cấu hình Mailpit và URL](docs/testing/issue-40-uyen/t4-3012.md#mailpit), kiểm lại Vue đạt 2/2 thư nội bộ. Không gửi thêm Gmail.

**30/12/2026 · Uyên · #40** · [No13 kiểm trực tiếp hai tab](docs/testing/issue-40-uyen/no13-ui-3012.txt) trên `18cb892` bằng Computer Use. A lưu 60.000 đ, B bị 409 và giữ nháp 70.000 đ. DB vẫn 60.000 đ phiên bản 1. Sau tải lại, xác nhận mới và F5, cả hai tab cùng SQL là 70.000 đ phiên bản 2. Đã dọn DB thử. [KT-03 Gmail](docs/testing/issue-40-uyen/t4-3012.md) đã gửi thư kích hoạt (201), DB xác nhận kích hoạt rồi Admin reset (200). [Nhật ký Gmail](docs/testing/issue-40-uyen/gmail-3012.txt). Uyên xác nhận đã thấy đủ 2/2 thư Gmail gồm thư kích hoạt và thư cấp lại mật khẩu.

**30/12/2026 · #40 · Uyên kiểm bổ sung trên máy mình** · [Bảng A/B/C, lịch sử review và mục chưa chốt](docs/testing/issue-40-uyen/t4-3012.md) · [Kết quả HTTP/SQL](docs/testing/issue-40-uyen/t4-3012.txt) · [Demo](docs/testing/issue-40-uyen/DEMO.md). [PR #76](https://github.com/ngynneyu/team_19_no_3/pull/76) tại `18cb892`, main tại thời điểm kiểm là `9cf9fe8`. PHP tài khoản 356/356, auth_session 11/11, logout_home 6/6, No6 và No8 đạt. Vue No1–4 nhận 2 thư nội bộ, lỗi gửi và rollback đạt ở bộ PHP. SQL 3/3, NO40 74/74 gồm No13 hai tab tự động 200/409, giữ nháp và tải lại. Đã dọn DB thử. Tại thời điểm kiểm, nhóm chờ Hưng đối chiếu KT-03, kiểm No13 thủ công, review và chốt SHA, cả nhóm kiểm chéo và demo chung.

[Milestone T4](https://github.com/ngynneyu/team_19_no_3/milestone/2) gồm 12 việc chức năng và [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) do Hưng chủ trì. Mỗi người nhận 4 việc riêng. Hưng có thể bắt đầu [#28](https://github.com/ngynneyu/team_19_no_3/issues/28) và [#30](https://github.com/ngynneyu/team_19_no_3/issues/30), Vinh bắt đầu [#32](https://github.com/ngynneyu/team_19_no_3/issues/32), Uyên bắt đầu [#34](https://github.com/ngynneyu/team_19_no_3/issues/34). No1, No6 và No11 tiếp nối T2, mỗi chức năng chỉ tính điểm một lần.

| Issue · Mã | Công việc | Người nhận | Hạn | Phụ thuộc để nghiệm thu |
|---|---|---|---|---|
| [#28](https://github.com/ngynneyu/team_19_no_3/issues/28) · CV-T4-01 | A-BB-04 No3 Đăng ký và mail thật · [Vinh duyệt #57](https://github.com/ngynneyu/team_19_no_3/pull/57#pullrequestreview-6445440759) · Đã ghép `56aa8eb` | Hưng (A) | 24/12/2026 | [#6](https://github.com/ngynneyu/team_19_no_3/issues/6), [#7](https://github.com/ngynneyu/team_19_no_3/issues/7) |
| [#29](https://github.com/ngynneyu/team_19_no_3/issues/29) · CV-T4-02 | A-BB-05 No4 Kích hoạt · **Hoàn thành** · [PR #66](https://github.com/ngynneyu/team_19_no_3/pull/66) · [merge 8fe2aec](https://github.com/ngynneyu/team_19_no_3/commit/8fe2aec7adfd050cd9883aa12d3d3203fdc6ab96) · [CI 5/5](https://github.com/ngynneyu/team_19_no_3/actions/runs/51933939939) · [SMTP thật 0a23810](https://github.com/ngynneyu/team_19_no_3/pull/66#issuecomment-8032109067) | Hưng (A) | 25/12/2026 | [#28](https://github.com/ngynneyu/team_19_no_3/issues/28) |
| [#30](https://github.com/ngynneyu/team_19_no_3/issues/30) · CV-T4-03 | A-BB-02 No1 Quên mật khẩu · [Uyên duyệt #58](https://github.com/ngynneyu/team_19_no_3/pull/58#pullrequestreview-6489666143) · Đã ghép `ac1ccf9` | Hưng (A) | 26/12/2026 | [#6](https://github.com/ngynneyu/team_19_no_3/issues/6), [#7](https://github.com/ngynneyu/team_19_no_3/issues/7) |
| [#31](https://github.com/ngynneyu/team_19_no_3/issues/31) · CV-T4-04 | A-BB-03 No2 Quản lý và reset · [Vinh duyệt #70](https://github.com/ngynneyu/team_19_no_3/pull/70#pullrequestreview-6519484562) · Đã ghép `21b6074` | Hưng (A) | 30/12/2026 | [#28](https://github.com/ngynneyu/team_19_no_3/issues/28), [#29](https://github.com/ngynneyu/team_19_no_3/issues/29), [#30](https://github.com/ngynneyu/team_19_no_3/issues/30) |
| [#32](https://github.com/ngynneyu/team_19_no_3/issues/32) · CV-T4-05 | B-BB-02 No7 Thêm khách · [Uyên duyệt #59](https://github.com/ngynneyu/team_19_no_3/pull/59#pullrequestreview-6457810249) · Đã ghép `8da7f84` | Vinh (B) | 23/12/2026 | [#8](https://github.com/ngynneyu/team_19_no_3/issues/8) |
| [#33](https://github.com/ngynneyu/team_19_no_3/issues/33) · CV-T4-06 | B-BB-03 No8 Sửa khách | Vinh (B) | 25/12/2026 | [#32](https://github.com/ngynneyu/team_19_no_3/issues/32) |
| [#36](https://github.com/ngynneyu/team_19_no_3/issues/36) · CV-T4-07 | B-BB-01 No6 Lọc, thống kê và xóa · [Uyên duyệt #67](https://github.com/ngynneyu/team_19_no_3/pull/67#pullrequestreview-6509939423) · Đã ghép `316caad` | Vinh (B) | 28/12/2026 | [#32](https://github.com/ngynneyu/team_19_no_3/issues/32), [#33](https://github.com/ngynneyu/team_19_no_3/issues/33), [#34](https://github.com/ngynneyu/team_19_no_3/issues/34), [#35](https://github.com/ngynneyu/team_19_no_3/issues/35) |
| [#38](https://github.com/ngynneyu/team_19_no_3/issues/38) · CV-T4-08 | B-BB-04 No9 Chi tiết khách · **Hoàn thành** · [PR #69](https://github.com/ngynneyu/team_19_no_3/pull/69) | Vinh (B) | 30/12/2026 | [#32](https://github.com/ngynneyu/team_19_no_3/issues/32), [#33](https://github.com/ngynneyu/team_19_no_3/issues/33), [#34](https://github.com/ngynneyu/team_19_no_3/issues/34), [#35](https://github.com/ngynneyu/team_19_no_3/issues/35), [#36](https://github.com/ngynneyu/team_19_no_3/issues/36), [#37](https://github.com/ngynneyu/team_19_no_3/issues/37) |
| [#34](https://github.com/ngynneyu/team_19_no_3/issues/34) · CV-T4-09 | C-BB-01 No9 Lịch sử và hẹn · [#56](https://github.com/ngynneyu/team_19_no_3/pull/56) ghép `14da964` · [Kiểm lại](docs/testing/issue-40-uyen/RESULTS.md) | Uyên (C) | 24/12/2026 | [#8](https://github.com/ngynneyu/team_19_no_3/issues/8), [#13](https://github.com/ngynneyu/team_19_no_3/issues/13) |
| [#35](https://github.com/ngynneyu/team_19_no_3/issues/35) · CV-T4-10 | C-BB-03 No12 Tạo đơn · 73/73 ca đạt · Đã ghép [PR #61](https://github.com/ngynneyu/team_19_no_3/pull/61) tại `323dce4` · [Kiểm lại #40](docs/testing/issue-40-uyen/README.md) · [Minh chứng No12](docs/testing/issue-35-no12/README.md) | Uyên (C) | 27/12/2026 | [#9](https://github.com/ngynneyu/team_19_no_3/issues/9), [#32](https://github.com/ngynneyu/team_19_no_3/issues/32) |
| [#37](https://github.com/ngynneyu/team_19_no_3/issues/37) · CV-T4-11 | C-BB-04 No13 Sửa đơn · [53/53 local](docs/testing/issue-37-no13/README.md) · [PR #64](https://github.com/ngynneyu/team_19_no_3/pull/64) ghép `a976359` · [Đối chiếu sau review](docs/testing/issue-40-uyen/README.md) · [Hưng duyệt #64](https://github.com/ngynneyu/team_19_no_3/pull/64#pullrequestreview-6559027778) | Uyên (C) | 29/12/2026 | [#35](https://github.com/ngynneyu/team_19_no_3/issues/35) |
| [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) · CV-T4-12 | C-BB-02 No11 Lọc, tổng và xóa · Đã ghép `6475721` · [PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72) · [87/87 trước ghép](docs/testing/issue-39-no11/README.md) · [Kiểm lại](docs/testing/issue-40-uyen/RESULTS.md) | Uyên (C) | 31/12/2026 | [#35](https://github.com/ngynneyu/team_19_no_3/issues/35), [#37](https://github.com/ngynneyu/team_19_no_3/issues/37), [#38](https://github.com/ngynneyu/team_19_no_3/issues/38) |
| [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) · CV-T4-13 | [Kiểm A/B/C trên f8ea8d9](docs/testing/issue-40-uyen/main-f8ea8d9.md) sau [#76](https://github.com/ngynneyu/team_19_no_3/pull/76). Đã đóng, đạt 14/14 mục. Đã hoàn thành phạm vi T4 | ALL · Hưng chủ trì | 03/01/2027 | [#28](https://github.com/ngynneyu/team_19_no_3/issues/28), [#29](https://github.com/ngynneyu/team_19_no_3/issues/29), [#30](https://github.com/ngynneyu/team_19_no_3/issues/30), [#31](https://github.com/ngynneyu/team_19_no_3/issues/31), [#32](https://github.com/ngynneyu/team_19_no_3/issues/32), [#33](https://github.com/ngynneyu/team_19_no_3/issues/33), [#34](https://github.com/ngynneyu/team_19_no_3/issues/34), [#35](https://github.com/ngynneyu/team_19_no_3/issues/35), [#36](https://github.com/ngynneyu/team_19_no_3/issues/36), [#37](https://github.com/ngynneyu/team_19_no_3/issues/37), [#38](https://github.com/ngynneyu/team_19_no_3/issues/38), [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) |

#### Phụ thuộc khi ghép T4

Các mũi tên đi từ việc bàn giao đến việc nhận. Sơ đồ rút gọn các đường đi đã thể hiện qua việc trung gian. Bảng trên ghi đủ mọi phụ thuộc trực tiếp của từng issue.

```mermaid
flowchart TD
    A28["#28 · Hưng · Đăng ký"] --> A29["#29 · Kích hoạt"]
    A29 --> A31["#31 · Quản lý user và reset"]
    A30["#30 · Hưng · Quên mật khẩu"] --> A31
    B32["#32 · Vinh · Thêm khách"] --> B33["#33 · Sửa khách"]
    B32 --> C35["#35 · Uyên · Tạo đơn"]
    B33 --> B36["#36 · Vinh · Lọc và xóa khách"]
    C34["#34 · Uyên · Chăm sóc"] --> B36
    C35 --> B36
    C35 --> C37["#37 · Sửa đơn"]
    B36 --> B38["#38 · Vinh · Chi tiết khách"]
    C37 --> B38
    B38 --> C39["#39 · Uyên · Tổng và xóa đơn"]
    A31 --> I40["#40 · ALL · Nộp T4"]
    C39 --> I40
```

Vinh và Uyên chốt vị trí component No9 ngay từ đầu. Uyên dùng khách mẫu T2 cho [#34](https://github.com/ngynneyu/team_19_no_3/issues/34). Vinh ghép lịch sử, các thẻ và liên kết sửa đơn ở [#38](https://github.com/ngynneyu/team_19_no_3/issues/38). Cả nhóm dùng mẫu bằng chứng PR trong [#40](https://github.com/ngynneyu/team_19_no_3/issues/40).

**Nghiệm thu và nộp tại cùng repo**

- [x] [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) **T4-01 · Bản tích hợp** — PHP + Vue trên `main` chạy với SQL cập nhật. Kiểm tra lại quyền sau khi khóa user và đổi ID. [Kết quả sau ghép](docs/testing/issue-40-uyen/main-f8ea8d9.md) gồm P-lock, P-1 và P-25. Đã đóng #40, đạt 14/14 mục. Phần trình bày email được xác nhận bên dưới.
  - **Uyên (C) · 28/12/2026** · [Góp ý của Hưng](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8147308145) sau #73 đã được xử lý trong [#74](https://github.com/ngynneyu/team_19_no_3/pull/74), ghép tại `9cf9fe8`. [Biên bản](docs/testing/issue-40-uyen/README.md) · SQL 3/3, nâng cấp 031 và 040, NO40 74/74, No12/13 132/132, No11 87/87, T2 5/5, PHP lint 50/50, PHP 116+29+3, Node 320/320 và build đạt. Tại thời điểm kiểm, nhóm chờ Hưng kiểm No13, thư ngoài và chốt SHA. [Vinh xác nhận No6–9 và phần A](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8154446527).
  - [x] Hưng trình bày hai thư đã nhận, kích hoạt một lần và kết quả khi gửi email thất bại. **02/01/2027 · Người dùng xác nhận đã thực hiện trong cuộc trao đổi cập nhật PROGRESS.** [Gmail 2/2](docs/testing/issue-40-uyen/gmail-3012.txt) · [Kiểm kích hoạt và lỗi gửi/rollback](docs/testing/issue-40-uyen/t4-3012.md). Che mật khẩu, token và thông tin SMTP trong minh chứng.

**Vinh (B) · No6–9, kiểm chéo No1–4 và đối soát No11** · 28/12/2026, bản tích hợp **974a72f**. NO40 **69/69**, SQL 3/3, T2 5/5, PHP phần A 356/356, Vue phần A 4/4 mốc qua Mailpit. KT-05 phía B có B7-parallel tạo hai khách bằng hai phiên. [PR #75](https://github.com/ngynneyu/team_19_no_3/pull/75) · [Biên bản máy Vinh](docs/testing/issue-40-vinh/README.md).

### T5 · 10/01/2027

[Milestone T5](https://github.com/ngynneyu/team_19_no_3/milestone/3) gồm 7 việc bắt buộc và 5 việc nâng cao tùy chọn. Vinh chủ trì kiểm thử [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) song song với Uyên đối soát SQL [#50](https://github.com/ngynneyu/team_19_no_3/issues/50). Khi cả hai đạt, Vinh diễn tập [#51](https://github.com/ngynneyu/team_19_no_3/issues/51) trước khi Hưng cùng nhóm nộp [#52](https://github.com/ngynneyu/team_19_no_3/issues/52).

| Issue · Mã | Công việc | Người nhận | Hạn | Phụ thuộc để nghiệm thu |
|---|---|---|---|---|
| [#46](https://github.com/ngynneyu/team_19_no_3/issues/46) · CV-T5-01 | A-BB-06 No5 Hồ sơ | Hưng (A) | 05/01/2027 | [#28](https://github.com/ngynneyu/team_19_no_3/issues/28), [#29](https://github.com/ngynneyu/team_19_no_3/issues/29), [#31](https://github.com/ngynneyu/team_19_no_3/issues/31), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) |
| [#47](https://github.com/ngynneyu/team_19_no_3/issues/47) · CV-T5-02 | C-BB-05 No14 Báo cáo · [PR #78](https://github.com/ngynneyu/team_19_no_3/pull/78) · Đã ghép vào main ở `fb79289` · [Hưng duyệt #78](https://github.com/ngynneyu/team_19_no_3/pull/78#pullrequestreview-6559321412) | Uyên (C) | 06/01/2027 | [#38](https://github.com/ngynneyu/team_19_no_3/issues/38), [#39](https://github.com/ngynneyu/team_19_no_3/issues/39), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) |
| [#48](https://github.com/ngynneyu/team_19_no_3/issues/48) · CV-T5-03 | C-BB-06 Home User Nhắc việc · [Đã ghép #79](docs/testing/issue-48-home/README.md) · [Hưng duyệt #79](https://github.com/ngynneyu/team_19_no_3/pull/79#pullrequestreview-6558894229) | Uyên (C) | 07/01/2027 | [#7](https://github.com/ngynneyu/team_19_no_3/issues/7), [#34](https://github.com/ngynneyu/team_19_no_3/issues/34), [#36](https://github.com/ngynneyu/team_19_no_3/issues/36), [#37](https://github.com/ngynneyu/team_19_no_3/issues/37), [#38](https://github.com/ngynneyu/team_19_no_3/issues/38), [#39](https://github.com/ngynneyu/team_19_no_3/issues/39), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) |
| [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) · CV-T5-04 | Kiểm thử toàn hệ thống · [PR tổng hợp #83](https://github.com/ngynneyu/team_19_no_3/pull/83) · SHA nghiệm thu `bd5b78a` · [Uyên kiểm lại 32/32, tích hợp 60/60; đối chiếu phần Hưng](docs/testing/issue-49-uyen/pr83-review.md) · chờ xác nhận nhóm | ALL · Vinh chủ trì | 08/01/2027 | [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#46](https://github.com/ngynneyu/team_19_no_3/issues/46), [#47](https://github.com/ngynneyu/team_19_no_3/issues/47), [#48](https://github.com/ngynneyu/team_19_no_3/issues/48) |
| [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) · CV-T5-05 | SQL cuối và đối soát · [PR #80](https://github.com/ngynneyu/team_19_no_3/pull/80) · [CRM CI 5/5](https://github.com/ngynneyu/team_19_no_3/actions/runs/52741625739) · [Kết quả đối soát](docs/testing/issue-50-sql/README.md) · Hưng đã Approve, đã bổ sung kiểm thử sau review, chờ ghép main | Uyên (C) | 08/01/2027 | [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#47](https://github.com/ngynneyu/team_19_no_3/issues/47), [#48](https://github.com/ngynneyu/team_19_no_3/issues/48) |
| [#51](https://github.com/ngynneyu/team_19_no_3/issues/51) · CV-T5-06 | README và diễn tập trên ba máy | Vinh (B) | 09/01/2027 | [#49](https://github.com/ngynneyu/team_19_no_3/issues/49), [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) |
| [#52](https://github.com/ngynneyu/team_19_no_3/issues/52) · CV-T5-07 | Báo cáo, đóng góp và nộp cuối | ALL · Hưng chủ trì | 10/01/2027 | [#49](https://github.com/ngynneyu/team_19_no_3/issues/49), [#50](https://github.com/ngynneyu/team_19_no_3/issues/50), [#51](https://github.com/ngynneyu/team_19_no_3/issues/51) |

#### NC tùy chọn tại T5

Mốc nhóm áp dụng nếu thực hiện. Xem [checklist NC](#7-phần-nâng-cao). Chỉ [#43](https://github.com/ngynneyu/team_19_no_3/issues/43) cần chờ bản xuất CSV [#42](https://github.com/ngynneyu/team_19_no_3/issues/42). Riêng biểu đồ [#45](https://github.com/ngynneyu/team_19_no_3/issues/45) phải đối chiếu thêm với SQL [#50](https://github.com/ngynneyu/team_19_no_3/issues/50).

| Issue · Mã | Công việc | Người nhận | Mốc nhóm | Phụ thuộc để nghiệm thu |
|---|---|---|---|---|
| [#41](https://github.com/ngynneyu/team_19_no_3/issues/41) · A-NC-01 | Batch dọn tài khoản · 1 điểm | Hưng (A) | 10/01/2027 | [#28](https://github.com/ngynneyu/team_19_no_3/issues/28), [#29](https://github.com/ngynneyu/team_19_no_3/issues/29), [#31](https://github.com/ngynneyu/team_19_no_3/issues/31), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#46](https://github.com/ngynneyu/team_19_no_3/issues/46), [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) |
| [#42](https://github.com/ngynneyu/team_19_no_3/issues/42) · B-NC-01 | No6 Export CSV · 1 điểm | Vinh (B) | 10/01/2027 | [#36](https://github.com/ngynneyu/team_19_no_3/issues/36), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) |
| [#43](https://github.com/ngynneyu/team_19_no_3/issues/43) · B-NC-02 | No10 Import CSV · 3 điểm | Vinh (B) | 10/01/2027 | [#32](https://github.com/ngynneyu/team_19_no_3/issues/32), [#33](https://github.com/ngynneyu/team_19_no_3/issues/33), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#42](https://github.com/ngynneyu/team_19_no_3/issues/42), [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) |
| [#44](https://github.com/ngynneyu/team_19_no_3/issues/44) · C-NC-01 | No9 · Popup chăm sóc · 1 điểm | Uyên (C) | 10/01/2027 | [#34](https://github.com/ngynneyu/team_19_no_3/issues/34), [#38](https://github.com/ngynneyu/team_19_no_3/issues/38), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#47](https://github.com/ngynneyu/team_19_no_3/issues/47), [#48](https://github.com/ngynneyu/team_19_no_3/issues/48), [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) |
| [#45](https://github.com/ngynneyu/team_19_no_3/issues/45) · C-NC-02 | No14 · Biểu đồ · 1 điểm | Uyên (C) | 10/01/2027 | [#38](https://github.com/ngynneyu/team_19_no_3/issues/38), [#39](https://github.com/ngynneyu/team_19_no_3/issues/39), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#47](https://github.com/ngynneyu/team_19_no_3/issues/47), [#48](https://github.com/ngynneyu/team_19_no_3/issues/48), [#49](https://github.com/ngynneyu/team_19_no_3/issues/49), [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) |

#### Phụ thuộc khi ghép T5

Sơ đồ thể hiện các bước chính từ bản ghép T4. Bảng BB và bảng NC ghi đủ các phụ thuộc trực tiếp, gồm cả các issue chức năng ở mốc trước.

```mermaid
flowchart TD
    T40["#40 · Tích hợp T4"] --> A46["#46 · Hưng · Hồ sơ"]
    T40 --> C47["#47 · Uyên · Báo cáo"]
    T40 --> C48["#48 · Uyên · Nhắc việc"]
    A46 --> I49["#49 · ALL · Hồi quy"]
    C47 --> I49
    C48 --> I49
    C47 --> C50["#50 · Uyên · Đối soát SQL"]
    C48 --> C50
    I49 --> B51["#51 · Vinh · Diễn tập"]
    C50 --> B51
    B51 --> I52["#52 · ALL · Nộp T5"]
    subgraph NC["Nâng cao tùy chọn"]
        N41["#41 · Batch"]
        N42["#42 · Xuất CSV"] --> N43["#43 · Nhập CSV"]
        N44["#44 · Popup"]
        N45["#45 · Biểu đồ"]
    end
    I49 --> N41
    I49 --> N42
    I49 --> N44
    I49 --> N45
    C50 --> N45
```

**Nghiệm thu và hồ sơ cuối**

- [ ] [#52](https://github.com/ngynneyu/team_19_no_3/issues/52) **T5-01 · Hồ sơ nộp** — Đủ 28 điểm khối lượng BB. Nộp mã nguồn cuối, SQL và dữ liệu mẫu, README cài/chạy cùng tài khoản demo, checklist BB/NC, kết quả kiểm thử, báo cáo cuối kỳ và đóng góp từng người kèm liên kết PR/commit.
- [ ] [#52](https://github.com/ngynneyu/team_19_no_3/issues/52) **T5-02 · Demo** — Tạo Lead → lập đơn thanh toán một phần → thêm chăm sóc có hẹn → xem báo cáo và nhắc việc. Đổi sang user thứ hai, thử truy cập chéo và đối chiếu số tiền theo ví dụ ở mục 9.
- [ ] [#51](https://github.com/ngynneyu/team_19_no_3/issues/51) **T5-03 · Chạy độc lập và review** — Từ bản clone mới, nạp SQL, chạy PHP/Vue theo README. Mỗi thành viên giải thích phần mình, trình bày một ca kiểm thử và kết quả review chéo.

## 9. Sổ kiểm thử

Các ca dưới đây là **kết quả mong đợi**. Xem [biên bản T2](docs/README.md#nghiệm-thu-t2). Tổng hợp hồi quy tại [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) và [#49](https://github.com/ngynneyu/team_19_no_3/issues/49), đối soát SQL tại [#50](https://github.com/ngynneyu/team_19_no_3/issues/50), diễn tập tại [#51](https://github.com/ngynneyu/team_19_no_3/issues/51). Khi kiểm tra, ghi ngày, dữ liệu thử, kết quả thực tế, người review và liên kết bằng chứng cạnh mã KT. Xem thêm [kế hoạch kiểm thử](docs/testing/testing.md).

- [ ] **KT-01 · T2 trở đi · Hưng** — Mở URL và gọi API khi chưa đăng nhập, dùng sai vai trò hoặc vừa logout. Từ T4, khóa user đang hoạt động ở phiên khác. Yêu cầu tiếp theo phải bị chặn.
  - **02/01/2027 · #49 · d5b78a** · Uyên kiểm phiên CRM 401/403, khóa giữa phiên và chuyển Home. Đã đối chiếu lượt T4 của Hưng với lượt Vinh trên SHA nền #83, chờ Hưng xác nhận tại #49. [Chi tiết](docs/testing/issue-49-uyen/pr83-review.md). [Ma trận](docs/testing/issue-49-uyen/cases.tsv).
  - **T4 · #40 · Uyên** · 27/12/2026 · `6475721` · Codex kiểm local cho Uyên · P-status, P-guest, P-admin, P-logout, P-lock 5/5 · User chờ/khóa, sai vai trò, thu hồi phiên, cùng [T2 5/5](docs/testing/issue-40-uyen/regression.txt). [Minh chứng](docs/testing/issue-40-uyen/acceptance.txt) · Chờ Hưng review.
- [ ] **KT-02 · T2/T4/T5 · Cả nhóm** — Tạo hai user có khách cùng mã. Đăng nhập user thứ hai, thay ID trên URL và trong request xem/sửa/xóa khách, đơn và lịch sử chăm sóc của user thứ nhất. Thử cả API báo cáo. Kiểm tra dữ liệu trước và sau. Không được lộ hoặc thay đổi dữ liệu chéo.
  - **02/01/2027 · #49 · d5b78a** · Uyên đối chiếu hai User, Admin, guest, CSRF và DB trước/sau, kèm Home/No14/No5. [Ma trận](docs/testing/issue-49-uyen/cases.tsv).
  - **[#50 · 30/12/2026](docs/testing/issue-50-sql/README.md#kt-02)** — Codex chạy cho Uyên trên nền `fb79289` với thay đổi của [PR #80](https://github.com/ngynneyu/team_19_no_3/pull/80) (`bf3a44b`), chờ Hưng review. U1/U2 đổi ID hai chiều không đổi dữ liệu. 40/40 GET trả đúng 403. Phiên cũ bị từ chối cả sau mở khóa. Đổi A2x sang B3 trên Home và No14 không lẫn chủ.
  - **No14 · #47 · 30/12/2026** — Codex kiểm local cho Uyên. U1/U2 trùng KH00001, ID 1/25. Sau sửa #78, tên và đơn thêm 80.000 của U2 không ảnh hưởng JSON của U1, kể cả top 5 và `change_direction`. U2 có 37 đơn hợp lệ, doanh thu 9.440.000, đã thu 3.960.000, nợ 5.480.000. Từng chủ khớp SQL, chặn sai chủ ở No9/11 và kiểm CSRF. Guest, Admin, logout, khóa và phiên cũ sau mở khóa đều 403 đúng lý do. Đổi phiên khi GET chưa về đạt cả khi thiếu sự kiện tab. [Ca 1–12, 17–25, 37–39, 42](docs/testing/issue-47-no14/PR-DRAFT.md#cases).
  - **T4 · #40 · Uyên** · 27/12/2026 · `6475721` · Codex kiểm local cho Uyên · P-1 và P-25 2/2 · KH00001 ID 1/25, sai chủ, sai khách và CSRF. Hai tab xem No11 mốc 61–80. [Minh chứng](docs/testing/issue-40-uyen/acceptance.txt) · Chờ Hưng review.
  - **No11 · #39 · 26/12/2026** — Codex kiểm local cho Uyên, chờ Hưng review [PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72). [Quyền và phiên](docs/testing/issue-39-no11/README.md#kt-02) đạt. Hai User trùng KH00001 và DH000001, đổi ID trả 404, không xóa chéo. GET/DELETE thiếu phiên, sau logout, khóa hoặc Admin đều 403 đúng lý do. Đổi tab không hiện đơn cũ.
  - **No13 · 26/12** — [Ca 99–106, 112–130](docs/testing/issue-37-no13/http-sql.txt) đạt. Hai chủ trùng mã, sai chủ trả 404, sai phiên hoặc vai trò trả 403. F5 khi lỗi kiểm tra phiên cho thử lại. HTML 403/404/409/422 giữ nháp và cho thử lại. Back bỏ qua ID đã xóa và xác minh lại phiên trước khi tải danh sách nếu lần kiểm tra trước chưa xong hoặc gặp lỗi. Ẩn form khi chưa xác minh được phiên. Thử lại giữ nháp nếu chỉ đổi tên hoặc ảnh và bỏ nháp khi đổi tài khoản. Sau 403 wrong_role, thông báo Admin đến muộn vẫn giữ màn hình đăng nhập ở tab sửa đơn.
  - **No1 · #48 · Nhắc việc** — 30/12/2026, trợ lý chạy tự động local cho Uyên. Đã ghép #79. [KT-02](docs/testing/issue-48-home/README.md#kt02): KH00001 ID 1/25, đơn 2/50; giả chủ không đổi kết quả, chéo chủ 404, sai quyền/CSRF 403, SQL hai bên không đổi. Đổi tab không lộ bảng cũ.
- [ ] **KT-03 · T4 · Hưng** — Kiểm tra link hết hạn, link đã dùng, yêu cầu reset lặp và lỗi gửi thư. Nếu gửi thư kích hoạt thất bại, hệ thống phải dọn bản ghi mới. Reset gửi lỗi phải giữ mật khẩu cũ và cờ yêu cầu.
  - **02/01/2027 · #49 · d5b78a** · CI SMTP nội bộ tại SHA nền #83 có đủ các nhánh; hai thư ngoài do Uyên kiểm hộ Hưng ở T4, dùng làm bằng chứng phần thư thật. Còn chờ xác nhận No5 của phần A tại #49. [Chi tiết](docs/testing/issue-49-uyen/pr83-review.md). [Ma trận](docs/testing/issue-49-uyen/cases.tsv).
  - **30/12/2026 · Uyên** · Đã nhận đủ 2/2 thư Gmail gồm thư kích hoạt và thư cấp lại mật khẩu. [HTTP và SQL](docs/testing/issue-40-uyen/gmail-3012.txt) · [Các ca lỗi và rollback](docs/testing/issue-40-uyen/t4-3012.md). Chờ Hưng đối chiếu.
  - **28/12/2026 · #40** · Codex kiểm trên máy Uyên với [PR #73](https://github.com/ngynneyu/team_19_no_3/pull/73) tại 61f2bc5. Đăng ký 90/90, kích hoạt 53/53, quên mật khẩu 90/90, quản lý User 123/123. [Vue và HTTP](docs/testing/issue-40-uyen/integration-2812.txt) nhận hai thư nội bộ qua Mailpit. NO40 đạt 69/69 sau sửa thời gian chờ PHP ở bộ chạy local. Chưa xác nhận thư ngoài hoặc thay nhóm duyệt bài.
- [ ] **KT-04 · T4 · Vinh** — Nhập cùng số điện thoại ở hai định dạng. Trong cùng user phải phát hiện trùng, khác user được phép. Thử xóa user có khách, khách có đơn hủy và khách chỉ có lịch sử chăm sóc.
  - **02/01/2027 · #49 · d5b78a** · Uyên kiểm chéo No6–9 của Vinh, liên hệ, phân loại, xóa và số liệu theo chủ; từng ca trong bảng. [Ma trận](docs/testing/issue-49-uyen/cases.tsv).
  - **T4 · #40 · Uyên** · 27/12/2026 · `6475721` · Codex kiểm local cho Uyên · B7-contact, B6-delete, P-lock, J8a 4/4 · hai định dạng số, User có khách, khách chỉ lịch sử hoặc còn đơn hủy. [Minh chứng](docs/testing/issue-40-uyen/VINH.md) · Chờ Hưng review.
- [ ] **KT-05 · T4 · Vinh và Uyên** — Tạo đồng thời hai khách hoặc hai đơn cho cùng user. Kiểm mã không trùng. Thử thay thành tiền trên request, thanh toán một phần bằng 0 hoặc bằng tổng, đơn hủy và chuyển Lead.
  - **02/01/2027 · #49 · d5b78a** · Uyên kiểm hai phiên và hai worker, mã KH/DH, dữ liệu tiền, rollback, hủy/xóa và mốc chuyển đổi. [Ma trận](docs/testing/issue-49-uyen/cases.tsv).
  - **[#50 · 30/12/2026](docs/testing/issue-50-sql/README.md#kt-05)** — Codex chạy cho Uyên trên nền `fb79289` với thay đổi của [PR #80](https://github.com/ngynneyu/team_19_no_3/pull/80) (`bf3a44b`), chờ Hưng review. U1/U2 và chủ Write đạt 7/7 nhóm ghi. Hai phiên tạo mã riêng, No13 từ chối form cũ 409, gửi lại yêu cầu thành công chỉ tăng phiên bản một lần.
  - **T4 · #40 · Vinh (B)** · 28/12/2026, bản tích hợp **974a72f**. B7-parallel dùng hai phiên cùng User và hai PHP worker để tạo hai khách, nhận 201 với KH00002 và KH00003. Edit-tabs và Edit-parallel là ca riêng cho hai phiên sửa cùng một đơn. [Log máy Vinh](docs/testing/issue-40-vinh/results.txt#L51-L69). Các ca tạo đồng thời hai đơn, sửa thành tiền trong request và biên thu một phần dùng [log No12/13 của Uyên](docs/testing/issue-40-uyen/regression.txt#L135-L215) (ca 9, 43–48, 61 và 80).
  - **T4 · #40 · Uyên** · 27/12/2026 · `6475721` · Codex kiểm local cho Uyên · B7-parallel 1/1, No12/13 132/132 và [Edit-tabs và Edit-parallel 2/2](docs/testing/issue-40-uyen/final-check.txt) (bản sửa local chặn tab cũ 409, giữ 60.000 đ, [chi tiết No13](docs/testing/issue-40-uyen/RESULTS.md#no13-và-hai-tab)) · hai phiên tạo KH và DH, tiền giả, biên thu và rollback. [Minh chứng](docs/testing/issue-40-uyen/RESULTS.md) · Chờ Hưng review.
  - **T4 · #40 · Uyên · 28/12/2026** · [KT-05 sau review](docs/testing/issue-40-uyen/review-2812.txt) · 409 khi xác nhận và khi lưu, chặn A → B → A cùng giây, kiểm riêng updated và biên nhận gửi lại. Sau 404 vẫn giữ nháp ở [bước nhập](docs/testing/issue-40-uyen/deleted-conflict.png) và [bước xác nhận](docs/testing/issue-40-uyen/deleted-confirmed.png). Đã sửa SHA trong hồ sơ. DB cũ cần [040](database/README.md#no13) trước API. Theo dõi CI riêng của nhánh `fix/40-no13-review` trong PR.
  - **No11 · #39 · 26/12/2026** — Codex kiểm local cho Uyên, chờ Hưng review [PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72). [Tiền và chuyển Lead](docs/testing/issue-39-no11/README.md#kt-05) đạt. No12 tạo 200.000 thu 50.000, No13 sửa 300.000 thu đủ, hủy rồi xóa đơn cuối. No6/9 về 0 đơn, khách giữ loại 2, `converted_at` và lịch sử.
  - **No13 · 26/12** — [Ca 74–98, 109](docs/testing/issue-37-no13/http-sql.txt) đạt. Giữ mã, tính lại tiền, đổi khách và rollback. Hồi quy tạo đồng thời No12 đạt ca 61.
- [ ] **KT-06 · T4/T5 · Uyên** — Tạo hai lần chăm sóc có hẹn khác nhau rồi thêm một lần lùi ngày. Hẹn hiện tại không đổi. Xóa lần mới nhất phải khôi phục hẹn của lần kế tiếp. Xóa hết thì hẹn trống.
  - **02/01/2027 · #49 · d5b78a** · Uyên kiểm 10 chuyển tiếp chăm sóc và SQL đối chiếu hẹn tại No9/No6/Home. Chạy lại tích hợp SQL 05 đạt 60/60 sau sửa runner 4264cca. Mời Hưng kiểm. [Log](docs/testing/issue-49-uyen/integrated-sql05-fixed.txt). [Ma trận](docs/testing/issue-49-uyen/cases.tsv).
  - **[#50 · 30/12/2026](docs/testing/issue-50-sql/README.md#kt-06)** — Codex chạy cho Uyên trên nền `fb79289` với thay đổi của [PR #80](https://github.com/ngynneyu/team_19_no_3/pull/80) (`bf3a44b`), chờ Hưng review. U1/U2 và chủ Care có ba đơn. Đạt 10/10 bước thêm, nhập lùi, trùng giờ, bỏ hẹn, xóa. No6/9 và Home khớp, nợ giữ 150.000 đ.
  - **29/12/2026 · #40 · Uyên** · [J8b](docs/testing/issue-40-uyen/no11-2912.md) trên `acc2dcf`. NO40 74/74. Sau DELETE, chờ GET và giao diện báo xóa thành công, tổng 0, rồi mới về Home. GET chậm thêm 1.200 ms vẫn đạt trên Chromium 149 và 156.
  - **T4 · #40 · Uyên** · 27/12/2026 · `6475721` · Codex kiểm local cho Uyên · J 16/16 và C 4/4 · 200.000, thu 50.000 → 75.000, hẹn lùi/trùng, xóa và giữ loại. [Minh chứng](docs/testing/issue-40-uyen/RESULTS.md) · Chờ Hưng review.
  - **22/12 · Trước UI** — [Bản 705724e](https://github.com/ngynneyu/team_19_no_3/commit/705724e) đạt 116/116 ca Edge → PHP → MySQL cho #34, gồm kiểm tra quyền (KT-02) và đồng bộ hẹn (KT-06). [Bảng kết quả trong #56](https://github.com/ngynneyu/team_19_no_3/pull/56).
  - **23/12 · Sau UI** — [CI của db09ea0](https://github.com/ngynneyu/team_19_no_3/actions/runs/51115446683) đạt 2/2. Local đạt 176/176 test Vue và build. Trên Edge → Vue → PHP → MariaDB với bản sao dữ liệu T2, đã thử đăng nhập, chuyển giữa Khách hàng, Đơn hàng và Trang chủ, mở No9 bằng URL, hủy và thêm chăm sóc có hẹn. Tải lại thấy hẹn mới. Xóa rồi tải lại khôi phục cả hai thẻ, SQL còn 48 dòng lịch sử như ban đầu. **Đã chạy lại đầy đủ trên UI mới ở 30b0732, kết quả cuối 116/116 đạt, không bỏ qua**. Lượt đầu đạt 101 ca, 15 ca dùng bộ chọn cũ đã chạy lại và đạt sau khi cập nhật theo UI mới. [Biên bản và kết quả từng ca](docs/testing/no9-ui-regression-20261223.md).
  - **No1 · #48 · Nhắc việc** — 30/12/2026, trợ lý chạy tự động local cho Uyên. Đã ghép #79. [KT-06](docs/testing/issue-48-home/README.md#kt06): khách 66, 10/10 bước No9 → Home khớp SQL. C nhập lùi giữ B, D cùng giây thắng B, xóa D khôi phục B, bỏ hẹn rồi xóa khôi phục đúng, xóa hết về NULL.
- [ ] **KT-07 · T4/T5 · Uyên** — Thử hơn 10 đơn, đổi kích thước trang và đối chiếu dòng tổng. Kiểm doanh thu theo ngày đặt, tháng không có giao dịch, top 5, bộ lọc 24/25 tháng và công nợ hiện tại.
  - **02/01/2027 · #49 · d5b78a** · Uyên kiểm tổng No11 qua nhiều trang và No14 hai chủ, biên 24/25 tháng, tháng trống, nợ ngoài kỳ. [Ma trận](docs/testing/issue-49-uyen/cases.tsv).
  - **[#50 · 30/12/2026](docs/testing/issue-50-sql/README.md#kt-07)** — Codex chạy cho Uyên trên nền `fb79289` với thay đổi của [PR #80](https://github.com/ngynneyu/team_19_no_3/pull/80) (`bf3a44b`), chờ Hưng review. U1/U2 và A/B khớp 6/6 mốc tiền, kỳ 1/12/24 tháng, chặn 25 tháng, top hòa và tháng trống. Chênh ±1 đ trên 100.000 đ vẫn đúng chiều khi làm tròn 0%. Kiểm thêm tỷ lệ chuyển đổi 200% và 10.001 đơn.
  - **No14 · #47 · 30/12/2026** — Codex kiểm local cho Uyên. Mỗi chủ có 36 đơn hợp lệ, doanh thu 9.360.000, nợ 5.400.000. No11 có 48 dòng cả hủy, tổng giữ nguyên qua mọi trang cỡ 10/20. Tập ba đơn cho doanh thu 500.000, đã thu 350.000, trung bình 250.000. Thêm 80.000 ngoài kỳ, No11 lọc ngày còn nợ 150.000, No14 nợ hiện tại 230.000. Đã đối chiếu No9/11–14 qua tạo, sửa, hủy và xóa. Sau sửa #78, kiểm lại cả bốn chiều thay đổi của tập ba đơn và thử lại cùng kỳ khi GET chưa trả header. [Biên bản, ảnh và SQL](docs/testing/issue-47-no14/README.md).
  - **No14 · #47 · KT-07 · 30/12/2026** — Codex kiểm 10.001 đơn, doanh thu 9.990.998.990.009.001 đ trước và sau khi thu đủ. [Ca 35](docs/testing/issue-47-no14/README.md#the-tien) đạt 28/28 lượt trên Chromium với 14 độ rộng từ 320 đến 1920 px và 2 trạng thái công nợ. Đã kiểm thêm Firefox, WebKit. Đã ghép #78.
  - **29/12/2026 · #40 · Uyên** · [No11 sau góp ý của Hưng](docs/testing/issue-40-uyen/no11-2912.md) · Checkbox giữ 17×17 px khi nhấn tại 375 và 1440 px. Đạt 8/8 phép đo trên mỗi bản Chromium 149 và 156. Sau [sửa bài kiểm thử 503](docs/testing/issue-40-uyen/no11-2912.md#ca-503-trên-5173), hai lượt ghép liên tiếp trên Vue 5173 / API 8000 đều đạt T2 5/5 và No11 87/87. Chờ xác minh phiên rồi mới bấm Thử lại tại lỗi danh sách. Đối chứng trễ 5.250 ms đạt, giữ timeout cũ. Ngày đặt trên No9/11/12/13 và cả Ngày đặt từ / đến dùng `dd-mm-yyyy`, API và DB giữ ISO. No12/13 132/132, Node 322/322, build đạt. [Log](docs/testing/issue-40-uyen/no11-2912.txt).
  - **T4 · #40 · Uyên** · 27/12/2026 · `6475721` · Codex kiểm local cho Uyên · No11 · M 29/29, S 2/2 · hai chủ 2 → 23 đơn, trang 10/20, lọc 1–4, tổng No6/9/11 khớp trước sửa. [Minh chứng](docs/testing/issue-40-uyen/RESULTS.md) · Tại thời điểm kiểm, nhóm chờ Hưng review.
  - **No11 · #39 · 26/12/2026** — Codex kiểm local cho Uyên, chờ Hưng review [PR #72](https://github.com/ngynneyu/team_19_no_3/pull/72). [Lọc và đối soát](docs/testing/issue-39-no11/README.md#kt-07) đạt. Tập 14 đơn ở 10/20 dòng giữ 1.600.000 / 350.000 / 1.250.000 đ. Xóa đơn thu một phần còn 13 đơn và 1.400.000 / 300.000 / 1.100.000 đ. Tập 11 xóa dòng cuối trang 2 về trang 1. Kiểm lại ngày 27/12, ca 82–83 xác nhận tên cũ chỉ có BOM vẫn hiển thị đúng mã khách, 48 đơn và ba tổng khi hủy xóa. Ca 84–87 kiểm tra No12/13 chặn tên sản phẩm rỗng, No11 giữ trang với tên sản phẩm cũ và No6/11 từ chối ID xóa sai mà không ghi dữ liệu.
- [ ] **KT-08 · T5 · Hưng và Uyên** — Kiểm hẹn hôm qua, cuối hôm nay và ngày mai. Mở “Xem tất cả” từ cả hai bảng. Kiểm đúng điều kiện lọc, số tổng, trạng thái rỗng và giới hạn 10 dòng mỗi bảng.
  - **02/01/2027 · #49 · d5b78a** · Uyên kiểm hai bảng Home, biên hẹn, 12 dòng và hai liên kết; review Hưng tại #79 đã đối chiếu tổng và lọc, chờ đồng kiểm trên SHA nền #83. [Chi tiết](docs/testing/issue-49-uyen/pr83-review.md). [Ma trận](docs/testing/issue-49-uyen/cases.tsv).
  - **[#50 · 30/12/2026](docs/testing/issue-50-sql/README.md#kt-08)** — Codex chạy cho Uyên trên nền `fb79289` với thay đổi của [PR #80](https://github.com/ngynneyu/team_19_no_3/pull/80) (`bf3a44b`), chờ Hưng review. U1/U2, A/B, Clock và Bulk. 3 đến hạn, 1 quá hạn, hai bảng 10/12 dòng, tổng nợ 750.000 đ. Sau thu đủ ở No13, Home và No14 cùng về 0 nợ trên một tab.
  - **No1 · #48 · Nhắc việc** — 30/12/2026, trợ lý chạy tự động local cho Uyên. Đã ghép #79. [KT-08](docs/testing/issue-48-home/README.md#kt08): 5 mốc → 3 đến hạn/1 quá hạn ở hai múi giờ. Tập 12 khách/11 quá hạn/12 đơn → 10 + 10 dòng, tổng 1.500.000 đ. No6 lọc ngay; No13 thu đủ 150.000 → 0 đ còn nợ. [No11 lọc 1+2](docs/testing/issue-48-home/no11.md) khớp SQL. Sau khi xóa còn 11 đơn, 1.350.000 đ.
- [ ] **KT-09 · T5 · Vinh** — Chạy lại demo từ bản clone sạch, kiểm hướng dẫn, dữ liệu mẫu, tài khoản, phiên đăng nhập và lỗi biểu mẫu. Tổng hợp kết quả của cả ba người.

### Ví dụ đối soát tiền

Dùng một user thử chỉ có một khách và ba đơn sau, cùng nằm trong kỳ báo cáo. User thứ hai có dữ liệu riêng. Các giá trị tính bằng đồng.

| Đơn | Phép tính | Trạng thái | Doanh thu | Đã thu | Còn nợ |
|---|---|---|---:|---:|---:|
| DH000001 | 2 × 100.000 | Một phần | 200.000 | 50.000 | 150.000 |
| DH000002 | 1 × 300.000 | Đã thanh toán | 300.000 | 300.000 | 0 |
| DH000003 | 1 × 90.000 | Đã hủy | 0 | 0 | 0 |
| **Tổng** | | **2 đơn tính doanh thu** | **500.000** | **350.000** | **150.000** |

No6 và No9 phải hiện 2 đơn tính doanh thu. No11 khi chưa lọc vẫn liệt kê cả 3 đơn. No14 có giá trị đơn trung bình 250.000 đồng. Home User chỉ nhắc DH000001 với 150.000 đồng còn nợ. Sau khi thu đủ đơn này, kiểm tra doanh thu giữ nguyên, đã thu tăng lên 500.000 đồng và danh sách nợ trống.

## 10. Vướng mắc cần theo dõi

| Việc cần xác minh | Phụ trách | Mốc | Cách xác nhận |
|---|---|---|---|
| Quyền cộng tác và phiên bản từng máy | Hưng cùng nhóm | T2 | Kiểm tra quyền GitHub và ghi phiên bản PHP phục vụ API, Node, Vue, DB của từng người. [Biên bản khởi tạo](docs/testing/bootstrap-check.md) phản ánh lần kiểm tra ngày 07/12 |
| Kết nối DB trên máy Uyên | Uyên, Hưng tổng hợp | T2 | Đã xử lý lỗi 2002, PDO SELECT 1 trả 1 trên MariaDB 10.4.32. PHP CLI và Apache 8.6.0, npm ci/build/dev đã kiểm tra. [Minh chứng ở #3](https://github.com/ngynneyu/team_19_no_3/issues/3#issuecomment-7645529850). Chưa nghiệm thu SQL mẫu |
| Xác thực admin | Hưng | Trước khi thử đăng nhập T2 | Đã xác nhận giữ nguyên `admins.password VARCHAR(64)`. Cần mã xử lý hoặc SQL mẫu để đối chiếu cơ chế cũ. User dùng `VARCHAR(255)`, `password_hash()` và `password_verify()` |
| [#40 · Nghiệm thu](docs/testing/issue-40-uyen/main-f8ea8d9.md) | Hưng chủ trì, Uyên kiểm A/B/C | Trước 03/01/2027 (nội bộ) | Đã đóng, đạt 14/14 mục. Phần trình bày email được người dùng xác nhận ngày 02/01/2027. Theo dõi timeout ca 503. |
| Quy tắc có nhiều cách hiểu | Vinh và Uyên | Trước phần liên quan ở T4/T5 | Đối chiếu [các điểm cần làm rõ](docs/design/analysis.md) về mã khách khi sửa, thay đổi phân loại, hai lần chăm sóc trùng thời gian và tỷ lệ chuyển đổi khi không có khách mới. Ghi nhận câu trả lời của giảng viên |
| #50 · Kiểu tiền cho #45 | Uyên bàn giao Vinh, Hưng review | Trước nghiệm thu #50 | [Quy ước sau review #78](docs/testing/issue-50-sql/README.md#kt-07) · No14 dùng số đến giới hạn an toàn JS, vượt ngưỡng trả chuỗi. Home trả chuỗi tiền. So đồng bằng BigInt trước khi đổi đơn vị vẽ. |
| Giờ chốt và phòng vấn đáp | Cả nhóm | Trước từng mốc | Kiểm tra thông báo mới, cập nhật lịch nếu thay đổi và lưu xác nhận gửi link T2 |

Khi phát sinh lỗi, ghi mã công việc, bước tái hiện, kết quả mong đợi và thực tế, người phụ trách, hạn xử lý và PR sửa lỗi. Chỉ đóng lỗi sau khi chạy lại ca tương ứng.
