# Tiến độ — Nhóm 19, No.3 CRM

## Nguồn và cách ghi trạng thái

Căn cứ chính: [assigne_list.md](docs/requirements/assigne_list.md), phần chung và No.3; [thông báo giảng viên](docs/requirements/lecturer-note.md); [đặc tả CRM](docs/requirements/No3_quan_ly_khach_hang_crm.md). HTML chỉ minh họa, được dựng giao diện khác. Nếu HTML/đặc tả có CSV, popup, biểu đồ nhưng phân công xếp NC thì giữ mức NC.

Đây là kế hoạch nghiệp vụ, tất cả checkbox khởi tạo chưa chọn. Tạo thư mục, bộ khung hoặc repo không phải hoàn thành chức năng/checkpoint.

| Trạng thái | Điều kiện |
|---|---|
| Chưa bắt đầu | Chưa có triển khai/bằng chứng |
| Đang làm | Chưa chọn checkbox; thêm issue/PR và người thực hiện |
| Hoàn thành | Chạy đúng Vue → PHP → DB, kiểm tra quyền/validate/lỗi, được review và merge; thêm bằng chứng |

## Thành viên và vai trò

| Họ và tên | MSV | GitHub | Phụ trách thực tế |
|---|---|---|---|
| Nguyễn Tố Uyên | 23001952 | [ngynneyu](https://github.com/ngynneyu) | API/backend PHP |
| Trần Hoàng Quốc Hưng | 23001891 | Bổ sung sau | Database |
| Vũ Khắc Huy Vinh | 23001956 | [huyvinh005](https://github.com/huyvinh005) | Giao diện/frontend Vue |

Đã có họ tên và MSV của ba thành viên. GitHub của Hưng đang chờ bổ sung.

Nhóm đã chốt ba phần việc:

- **Uyên (ngynneyu) — API/backend:** sở hữu mã PHP Controller/Model, endpoint, auth/phân quyền, server validation, nghiệp vụ/transaction, email, JSON response và kiểm thử API.
- **Hưng — Database:** ERD/schema, bảng/khóa/ràng buộc/index, SQL tạo/cập nhật cấu trúc và seed; phối hợp truy vấn/báo cáo và kiểm tra tính nhất quán dữ liệu với API.
- **Vinh — Giao diện:** màn hình/component Vue, biểu mẫu, responsive, loading/empty/error, service API phía frontend và kiểm thử thao tác.

Ba người thống nhất schema, dữ liệu mẫu và hợp đồng API trước khi tích hợp. Hưng phụ trách script SQL; ngynneyu phụ trách mã PHP/Model dùng PDO và transaction, phối hợp Hưng về truy vấn/ràng buộc. Vinh tích hợp qua URL/JSON đã thống nhất.

Bảng A/B/C dưới đây giữ cách chia mảng và điểm khối lượng trong tài liệu giảng viên để đối chiếu yêu cầu, không phải cách gán người của nhóm. Mỗi mảng được thực hiện đủ phần API, database và giao diện theo phân công trên. Review A → C, B → A, C → B là quy tắc trong nguồn; người review thực tế sẽ được nhóm chốt riêng.

| Vai trò tài liệu | Mảng trọn luồng | BB | NC |
|---|---|---:|---:|
| A | Tài khoản và phân quyền | 10 | 1 |
| B | Khách hàng | 8 | 4 |
| C | Chăm sóc, đơn hàng, báo cáo và nhắc việc | 10 | 2 |
| Tổng | No.3 | 28 | 7 |

Điểm là khối lượng theo bảng phân công, không phải điểm thi hoặc tỷ lệ hoàn thành.

## Lịch và yêu cầu nộp

Lịch sơ bộ dùng mốc tham khảo repo nhóm 16 theo yêu cầu của nhóm. Mốc bắt buộc trong tài liệu là cuối tuần 2/4/5; ngày dương lịch bên dưới là kế hoạch nhóm, chưa có giờ chốt nộp được giảng viên xác nhận.

| Mốc | Ngày kế hoạch | Đầu ra |
|---|---|---|
| Bắt đầu | 07/12/2026 | Chốt người, môi trường, SQL/API và tệp dùng chung |
| T2 | 20/12/2026 | Login/logout/quyền/Home; khách hàng và đơn hàng tìm kiếm cơ bản; SQL mẫu; phân công; demo |
| T4 | 03/01/2027 | Nghiệp vụ chính đã ghép; quản lý tài khoản/email thật; SQL; checklist; lỗi còn lại |
| T5 | 10/01/2027 | Đủ BB; báo cáo/nhắc việc/hồ sơ; kiểm thử và hồ sơ nộp cuối |
| Vấn đáp dự kiến | Sáng 14/01/2027 | Tại phòng máy, theo thông báo giảng viên nhóm cung cấp |

Checkpoint cộng dồn. Khối lượng 20%–55%–25% không phải tỷ lệ điểm. Checkpoint đầu nộp **https://github.com/ngynneyu/team_19_no_3_CRM** và nhánh **main**; các checkpoint sau dùng cùng link. Nhóm tự gửi link cho giảng viên, chưa ghi nhận đã gửi.

## Việc chung trước tích hợp

- [ ] CH-01: bổ sung GitHub của Hưng, chốt người review và quyền cộng tác; đã có họ tên/MSV ba thành viên và đã chốt Uyên API, Hưng database, Vinh giao diện — Đang cập nhật.
- [ ] CH-02: giải quyết PHP 8.6.x theo tài liệu và xác nhận MySQL/MariaDB; kiểm tra môi trường từng máy — Chưa bắt đầu.
- [ ] CH-03 — Hưng chủ trì, cả nhóm thống nhất: schema, SQL/dữ liệu giả lập; mỗi người chạy độc lập; chưa tạo SQL trong bước cập nhật tài liệu — Chưa bắt đầu.
- [ ] CH-04 — ngynneyu: cung cấp auth/lấy user_id từ session sớm, API/JSON, mail và upload phía server; Vinh làm header/service API phía Vue, phối hợp thống nhất giao tiếp — Chưa bắt đầu.
- [ ] CH-05 — Hưng và ngynneyu: chuẩn bị customers/dữ liệu mẫu và API khách hàng để Vinh tích hợp; dùng chung cho chăm sóc/đơn hàng/báo cáo — Chưa bắt đầu.

No9 theo nguồn chia phần thông tin/thẻ số liệu/đơn hàng cho mảng B, lịch sử chăm sóc cho mảng C; nhắc việc thuộc C và gắn vào Home của mảng A. Khi triển khai, Hưng chuẩn bị dữ liệu/SQL, ngynneyu viết API cho các khối, Vinh ghép component trên trang. Tách component và controller/model theo trách nhiệm để hạn chế cùng sửa một tệp.

## A — Tài khoản và phân quyền

No1 có tổng 3 điểm BB cho cả Login/Home/quên mật khẩu; tách theo thời điểm dưới đây để theo dõi, không cộng điểm hai lần.

- [ ] A-BB-01 — No1, T2: login/logout chung Admin/User, quyền phía server, kiểm tra user bị khóa và khung hai Home bằng tài khoản mẫu — Chưa bắt đầu.
- [ ] A-BB-02 — No1, T4: quên mật khẩu ghi cờ yêu cầu, thông báo không lộ tài khoản, giới hạn gửi theo đề — Chưa bắt đầu.
- [ ] A-BB-03 — No2, T4 (2): tìm/lọc/phân trang user, khóa/mở khóa/xóa theo ràng buộc, admin reset và gửi email thật; rollback khi gửi lỗi — Chưa bắt đầu.
- [ ] A-BB-04 — No3, T4 (2): đăng ký ba bước, validate/avatar, gửi email kích hoạt thật, xử lý email trùng/hết hạn và lỗi gửi — Chưa bắt đầu.
- [ ] A-BB-05 — No4, T4 (1): token kích hoạt một lần, hạn 24 giờ, xử lý sai/đã dùng/hết hạn — Chưa bắt đầu.
- [ ] A-BB-06 — No5, T5 (2): hồ sơ chính user, tên/avatar/đổi mật khẩu; email không đổi — Chưa bắt đầu.
- [ ] A-NC-01 — Batch, T5 tùy chọn (1): CLI/Task Scheduler xóa user chưa kích hoạt quá một ngày, avatar và log theo đề — Chưa bắt đầu.

## B — Khách hàng

- [ ] B-BB-01 — No6 (2): T2 danh sách/tìm kiếm cơ bản; T4 đủ lọc lead/chăm sóc/ngày, phân trang 10/20, số đơn/doanh thu và xóa có ràng buộc — Chưa bắt đầu.
- [ ] B-BB-02 — No7, T4 (2): thêm ba bước, mã theo user, ít nhất một liên hệ, chuẩn hóa và kiểm tra trùng — Chưa bắt đầu.
- [ ] B-BB-03 — No8, T4 (2): sửa ba bước, kiểm tra chủ sở hữu và trùng trừ chính bản ghi — Chưa bắt đầu.
- [ ] B-BB-04 — No9, T4 (2): thông tin khách, thẻ số liệu, bảng đơn hàng; tích hợp khối chăm sóc của C — Chưa bắt đầu.
- [ ] B-NC-01 — No6, T5 tùy chọn (1): export CSV toàn bộ kết quả theo lọc, BOM và chống CSV injection — Chưa bắt đầu.
- [ ] B-NC-02 — No10, T5 tùy chọn (3): preview import, kiểm tra từng dòng/trùng tệp/trùng DB của user, transaction và thống kê kết quả — Chưa bắt đầu.

## C — Chăm sóc, đơn hàng và báo cáo

- [ ] C-BB-01 — No9, T4 (1): thêm/xóa lịch sử, kiểm tra thời gian, cập nhật hẹn theo lần mới nhất; route Vue riêng khi chưa làm NC popup — Chưa bắt đầu.
- [ ] C-BB-02 — No11 (2): T2 danh sách/tìm kiếm cơ bản; T4 đủ lọc/phân trang, dòng tổng doanh thu/đã thu/công nợ toàn kết quả, xóa đúng chủ — Chưa bắt đầu.
- [ ] C-BB-03 — No12, T4 (2): thêm đơn ba bước, một sản phẩm/đơn, server tính tiền, trạng thái/paid_amount, sinh mã và chuyển Lead trong transaction — Chưa bắt đầu.
- [ ] C-BB-04 — No13, T4 (2): sửa đơn, giữ mã, tính lại tiền và chuyển Lead theo đề — Chưa bắt đầu.
- [ ] C-BB-05 — No14, T5 (2): API JSON, KPI, bảng số liệu tháng đủ tháng bằng 0 và top 5 khách, lọc tối đa 24 tháng — Chưa bắt đầu.
- [ ] C-BB-06 — Home User, T5 (1): khách đến/quá hạn chăm sóc và đơn còn nợ, ghép vào Home của A — Chưa bắt đầu.
- [ ] C-NC-01 — No9, T5 tùy chọn (1): popup chăm sóc, cập nhật giao diện sau thao tác — Chưa bắt đầu.
- [ ] C-NC-02 — No14, T5 tùy chọn (1): bốn biểu đồ Chart.js theo đặc tả — Chưa bắt đầu.

## Checklist hồ sơ checkpoint

- [ ] T2-01: các chức năng T2 chạy thật Vue → PHP → DB, quyền server; nộp mã, SQL mẫu, bảng phân công và demo — Chưa bắt đầu.
- [ ] T2-02: nhóm gửi link repo và nhánh main cho giảng viên, lưu bằng chứng đã gửi — Chưa bắt đầu.
- [ ] T4-01: các chức năng T4 tích hợp, email thật; nộp SQL cập nhật, checklist và danh sách lỗi còn lại — Chưa bắt đầu.
- [ ] T5-01: đủ toàn bộ BB, SQL/dữ liệu giả lập, README/tài khoản demo, checklist BB/NC, kết quả kiểm thử, báo cáo và đóng góp từng người — Chưa bắt đầu.
- [ ] T5-02: demo khách hàng → đơn hàng → chăm sóc → báo cáo/nhắc việc; hai user đổi ID không truy cập chéo, đối chiếu số tiền với SQL mẫu — Chưa bắt đầu.
- [ ] T5-03: clone mới chạy được theo README; thành viên giải thích được code của mình và review chéo — Chưa bắt đầu.

## Vướng mắc

| Vấn đề | Trạng thái |
|---|---|
| Owner ngynneyu, public, tên team_19_no_3_CRM | Đã xác nhận trong chat |
| Phân công và thông tin thành viên | Đã có họ tên/MSV ba thành viên; Uyên/ngynneyu API, Hưng database, Vinh/huyvinh005 giao diện; GitHub của Hưng và người review còn chờ bổ sung |
| Nâng PHP XAMPP từ 8.2.12 lên 8.6.0 | Nhóm đã chốt; chưa có archive chính thức do lỗi kết nối nguồn tải, chưa cài hoặc kiểm thử bản mới |
| MariaDB so với MySQL | Cần xác nhận với giảng viên |
| Cơ chế mật khẩu admin, mâu thuẫn mã khách khi sửa, chuyển ngược Lead và mẫu số tỷ lệ chuyển đổi bằng 0 | Chưa chốt; xem analysis.md |
| SMTP phục vụ email thật ở T4 | Chưa cấu hình |
| Giờ chốt nộp và giờ/phòng vấn đáp cụ thể | Chưa có trong thông báo đã cung cấp |
