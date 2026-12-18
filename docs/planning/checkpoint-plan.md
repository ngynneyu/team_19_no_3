# Nhóm 19 · No.3 CRM — Review và kế hoạch checkpoint

Ngày cập nhật 18/12/2026 · [main trên GitHub](https://github.com/ngynneyu/team_19_no_3/tree/main) · [Milestone T2](https://github.com/ngynneyu/team_19_no_3/milestone/1) · [Milestone T4](https://github.com/ngynneyu/team_19_no_3/milestone/2) · [Milestone T5](https://github.com/ngynneyu/team_19_no_3/milestone/3) · [Danh sách issue](https://github.com/ngynneyu/team_19_no_3/issues)

**Đã giao đủ 25 issue T4 và T5.** Xem [tiến độ và sơ đồ phụ thuộc](../../PROGRESS.md#8-công-việc-và-hồ-sơ-từng-checkpoint) và [bảng T4](#t4--03012027).

## Căn cứ và kết quả rà soát

Dùng [phân công chung và No.3](../requirements/assigne_list.md) dòng 1–54, phần No3 để xác định BB/NC và hạn. Dùng [đặc tả](../requirements/No3_quan_ly_khach_hang_crm.md) để kiểm từng trường, thông báo, điều kiện lưu, thứ tự hiển thị và trường hợp lỗi. [HTML](../requirements/No3_quan_ly_khach_hang_crm.html) minh họa No1–14. [Ghi chú giảng viên](../requirements/lecturer-note.md) bổ sung quy định nộp và mật khẩu. Đã so nội dung ba tệp và năm tệp PHP trong repo với bản gốc tại `cuoi ky/cuoi ky`, trùng sau chuẩn hóa xuống dòng.

### Quy ước dự án và kết quả đối chiếu

- Phân công và vòng review đã được đồng bộ trong [README](../../README.md), [PROGRESS](../../PROGRESS.md) và [CONTRIBUTING](../../CONTRIBUTING.md). Hưng review Uyên, Vinh review Hưng, Uyên review Vinh.
- Đã xác minh quyền GitHub của Uyên là admin, Hưng và Vinh là write. [Issue #3](https://github.com/ngynneyu/team_19_no_3/issues/3) đã tổng hợp kết quả môi trường ba máy. Lệnh clone dùng repository `ngynneyu/team_19_no_3`.
- API ví dụ [announcement](../../final-api/app/model/announcement.php) cần bảng riêng. Giữ mẫu, không đưa bảng đó vào năm bảng CRM hay dùng endpoint mẫu làm bằng chứng hoàn thành CRM.

### Mức đáp ứng đề bài

- Đề yêu cầu mỗi người làm trọn DB → PHP → Vue theo mảng. Nhóm đã chốt phân công theo bảng dưới, gồm cả SQL riêng của từng người.
- T2 đã đóng 11/11 issue. Xem [#10](https://github.com/ngynneyu/team_19_no_3/issues/10), [kết quả tích hợp SQL](../../database/04_integration.md) và [biên bản kiểm thử](../README.md#nghiệm-thu-t2). Giữ các luồng này khi nghiệm thu T4 và T5.
- Hưng dùng lại [kiểm tra phiên](../../final-api/app/common/session.php) và quy định mật khẩu của giảng viên. Giữ `admins.password VARCHAR(64)` và `users.password VARCHAR(255)`. Kiểm tra lại đăng nhập sau khi kích hoạt, reset tại [#29](https://github.com/ngynneyu/team_19_no_3/issues/29), [#31](https://github.com/ngynneyu/team_19_no_3/issues/31).

## Lịch tích hợp

Giảng viên quy định **cuối tuần 2, 4, 5**, cộng dồn. 20% / 55% / 25% là khối lượng từng giai đoạn. Ngày dưới đây là lịch nội bộ dựa trên tuần 1 bắt đầu 07/12/2026 trong PROGRESS. Chưa có giờ chốt chính thức. Sáng 14/01/2027 dự kiến vấn đáp tại phòng máy.

| Thời gian | Kết quả cần có trên main | Điều kiện chuyển bước |
|---|---|---|
| 12–13/12 | Chốt phân công, môi trường, SQL đầu tiên, hợp đồng API | Cả ba chạy độc lập. Ưu tiên session và customers trước orders |
| 14–17/12 | Login, Home và hai danh sách tìm cơ bản | Ba luồng đọc DB mẫu qua PHP, thử hai user |
| 18–20/12 · T2 | 18 ghép, 19 demo thử và sửa, 20 nộp | Mã, SQL mẫu, phân công, demo. Gửi link repo và nhánh main cho giảng viên, lưu xác nhận |
| 21–27/12 | Đăng ký, kích hoạt, khách hàng, đơn và chăm sóc | Kiểm tra email thật, mã riêng từng user, giao dịch và điểm ghép No9 |
| 28–31/12 | Quản lý tài khoản, quên/reset, lọc, tổng, xóa và chi tiết | Kiểm tra lại T2, đối chiếu tiền, lỗi gửi mail, truy cập chéo |
| 01–03/01 · T4 | 01 ghép, 02 sửa lỗi, 03 nộp | PHP + Vue đã ghép, SQL cập nhật, checklist A/B/C và danh sách lỗi còn lại tại cùng repo |
| 04–07/01 | Hồ sơ, báo cáo, nhắc việc | Đối chiếu số liệu SQL và kiểm tra hai user trên toàn hệ thống |
| 08–10/01 · T5 | 08 kiểm thử và đối soát SQL, 09 chạy từ clone sạch và diễn tập, 10 nộp | Đủ 28 BB, hồ sơ cuối, demo trọn luồng tại cùng repo |

## Người nhận và review đã chốt

| Vai trò | Assignee | Phụ trách trọn DB → PHP → Vue | Review cho | Người duyệt PR của mình | BB / NC |
|---|---|---|---|---|---|
| A | Trần Hoàng Quốc Hưng (@thqhpla15) | Tài khoản, phân quyền, hai Home | Uyên (C) | Vinh | 10 / 1 |
| B | Vũ Khắc Huy Vinh (@huyvinh005) | Khách hàng, trang chi tiết No9 | Hưng (A) | Uyên | 8 / 4 |
| C | Nguyễn Tố Uyên (@ngynneyu) | Chăm sóc No9, đơn hàng, báo cáo, nhắc việc | Vinh (B) | Hưng | 10 / 2 |

Phân công này đã đồng bộ lên main. Điểm khối lượng BB gồm A (3+2+2+1+2), B (2+2+2+2), C (1+2+2+2+2+1). Đây là điểm khối lượng công việc theo đề.

**Phụ trách tệp chung** — Hưng giữ auth.php, mail.php, upload avatar và header Vue. Vinh giữ src/services/api.js và trang No9. Uyên ghép SQL, viết khối lịch sử No9 và khối nhắc việc để Hưng gắn vào Home. Mỗi người tự làm SQL, PHP, Vue và kiểm thử cho mảng của mình. Giữ nguyên helper giảng viên.

**Quy trình issue** — Cột **Phụ thuộc để nghiệm thu** liệt kê các issue trực tiếp trong “Blocked by” trên GitHub, kể cả việc T2 đã đóng. Có thể chuẩn bị phần độc lập song song. Chỉ gỡ nhãn `blocked` khi tất cả việc tiên quyết đã đóng. Hạn tính theo giờ Việt Nam. Với việc ALL, cả ba cùng nhận và người chủ trì tổng hợp kết quả. Cập nhật PROGRESS sau khi review và ghép vào `main`.

**Điều kiện đóng issue chức năng**

- Vue → PHP → DB chạy thật, không dùng dữ liệu viết cứng. PHP kiểm tra quyền với từng request, lấy user_id từ session. Chỉ đọc/ghi dữ liệu đúng chủ kể cả khi JOIN, tổng hợp và xuất báo cáo. Kiểm tra phiên sai vai trò và hai user khác nhau.
- No3, 7, 8, 12, 13 có nhập → xác nhận → hoàn tất, quay lại giữ dữ liệu, PHP kiểm khi xác nhận và kiểm lại trước lưu. No2, 6, 11 khi hoàn chỉnh mặc định 10, chọn 10/20 dòng. Helper mẫu mặc định 5 nên truyền tham số đúng tại từng API. Xử lý hủy, lỗi theo trường và kết quả trống theo đặc tả.
- PR ghi dữ liệu thử, thao tác, mong đợi, thực tế và bằng chứng. Không đưa dữ liệu khách thật hay thông tin đăng nhập dịch vụ vào repo. Nếu chưa chạy, ghi rõ chưa kiểm chứng.

## Danh sách công việc theo checkpoint

Ngày trong bảng là hạn nội bộ. Mở từng issue để xem ca kiểm thử và bằng chứng cần có trong PR. Dùng mẫu tại [#40](https://github.com/ngynneyu/team_19_no_3/issues/40).

### T2 · 20/12/2026

| Issue · Mã | Công việc | Người nhận | Hạn | Phụ thuộc để nghiệm thu |
|---|---|---|---|---|
| [#3](https://github.com/ngynneyu/team_19_no_3/issues/3) · CV-T2-01 | Môi trường và quyền | ALL · Hưng chủ trì | 13/12 | Đã có kết quả ba máy |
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

Ba issue SQL được tách từ phạm vi ban đầu để theo dõi đóng góp từng người. Mỗi thành viên có 3 issue riêng và 2 issue chung trong T2.

### T4 · 03/01/2027

[Milestone T4](https://github.com/ngynneyu/team_19_no_3/milestone/2) gồm 12 việc chức năng và [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) do Hưng chủ trì. Mỗi người nhận 4 việc riêng. Hưng có thể bắt đầu [#28](https://github.com/ngynneyu/team_19_no_3/issues/28) và [#30](https://github.com/ngynneyu/team_19_no_3/issues/30), Vinh bắt đầu [#32](https://github.com/ngynneyu/team_19_no_3/issues/32), Uyên bắt đầu [#34](https://github.com/ngynneyu/team_19_no_3/issues/34). No1, No6 và No11 tiếp nối T2, mỗi chức năng chỉ tính điểm một lần.

| Issue · Mã | Công việc | Người nhận | Hạn | Phụ thuộc để nghiệm thu | Nghiệm thu |
|---|---|---|---|---|---|
| [#28](https://github.com/ngynneyu/team_19_no_3/issues/28) · CV-T4-01 | A-BB-04 No3 Đăng ký và mail thật | Hưng (A) | 24/12/2026 | [#6](https://github.com/ngynneyu/team_19_no_3/issues/6), [#7](https://github.com/ngynneyu/team_19_no_3/issues/7) | Ba bước, kiểm email, mật khẩu chữ và số 8–32, tên, avatar tùy chọn JPG/JPEG/PNG/GIF ≤2 MB kiểm MIME thật và đuôi. Dọn tài khoản chưa kích hoạt quá một ngày cùng ảnh khi đăng ký lại. Mail thật có link 24h, lỗi gửi xóa bản ghi mới và log. |
| [#29](https://github.com/ngynneyu/team_19_no_3/issues/29) · CV-T4-02 | A-BB-05 No4 Kích hoạt | Hưng (A) | 25/12/2026 | [#28](https://github.com/ngynneyu/team_19_no_3/issues/28) | Mở link từ thư thật. Token hợp lệ kích hoạt một lần, xóa token và hạn. Kiểm sai, dùng lại, hết hạn và đăng nhập sau kích hoạt. |
| [#30](https://github.com/ngynneyu/team_19_no_3/issues/30) · CV-T4-03 | A-BB-02 No1 Quên mật khẩu | Hưng (A) | 26/12/2026 | [#6](https://github.com/ngynneyu/team_19_no_3/issues/6), [#7](https://github.com/ngynneyu/team_19_no_3/issues/7) | Chỉ user hoạt động được ghi cờ và thời gian, yêu cầu lặp chỉ cập nhật thời gian. Thông báo đồng nhất, chặn quá 5 lần/10 phút/phiên. Bước này không gửi mail. |
| [#31](https://github.com/ngynneyu/team_19_no_3/issues/31) · CV-T4-04 | A-BB-03 No2 Quản lý và reset | Hưng (A) | 30/12/2026 | [#28](https://github.com/ngynneyu/team_19_no_3/issues/28), [#29](https://github.com/ngynneyu/team_19_no_3/issues/29), [#30](https://github.com/ngynneyu/team_19_no_3/issues/30) | Admin tìm theo từ khóa, trạng thái, cờ reset. Khóa/mở đúng trạng thái, chặn xóa user có khách, dọn ảnh khi xóa hợp lệ. Chỉ reset khi có cờ, sinh 10 ký tự hoa/thường/số bằng random_int, gửi mail thật. Chống xử lý kép, gửi lỗi rollback cả hash và cờ. |
| [#32](https://github.com/ngynneyu/team_19_no_3/issues/32) · CV-T4-05 | B-BB-02 No7 Thêm khách | Vinh (B) | 23/12/2026 | [#8](https://github.com/ngynneyu/team_19_no_3/issues/8) | Ba bước, ít nhất một email/điện thoại/Facebook. Chuẩn hóa email và số, lưu NULL khi trống, kiểm URL. Mã nhập hợp lệ hoặc KH + 5 số tự sinh trong transaction. Chống trùng mã/email/điện thoại trong cùng user, thử hai yêu cầu đồng thời. |
| [#33](https://github.com/ngynneyu/team_19_no_3/issues/33) · CV-T4-06 | B-BB-03 No8 Sửa khách | Vinh (B) | 25/12/2026 | [#32](https://github.com/ngynneyu/team_19_no_3/issues/32) | Ba bước, mã bắt buộc, loại chính bản ghi khỏi kiểm tra trùng. Kiểm tra chủ khi tải và lưu, cập nhật converted_at theo phân loại. |
| [#36](https://github.com/ngynneyu/team_19_no_3/issues/36) · CV-T4-07 | B-BB-01 No6 Lọc, thống kê và xóa | Vinh (B) | 28/12/2026 | [#32](https://github.com/ngynneyu/team_19_no_3/issues/32), [#33](https://github.com/ngynneyu/team_19_no_3/issues/33), [#34](https://github.com/ngynneyu/team_19_no_3/issues/34), [#35](https://github.com/ngynneyu/team_19_no_3/issues/35) | Lọc phân loại, ngày tạo và đến hạn cuối hôm nay. Hiện số đơn/doanh thu bỏ đơn hủy. Có bất kỳ đơn nào kể cả hủy thì chặn xóa, nếu được xóa thì dọn lịch sử cùng transaction. |
| [#38](https://github.com/ngynneyu/team_19_no_3/issues/38) · CV-T4-08 | B-BB-04 No9 Chi tiết khách | Vinh (B) | 30/12/2026 | [#32](https://github.com/ngynneyu/team_19_no_3/issues/32), [#33](https://github.com/ngynneyu/team_19_no_3/issues/33), [#34](https://github.com/ngynneyu/team_19_no_3/issues/34), [#35](https://github.com/ngynneyu/team_19_no_3/issues/35), [#36](https://github.com/ngynneyu/team_19_no_3/issues/36), [#37](https://github.com/ngynneyu/team_19_no_3/issues/37) | Thông tin, sáu thẻ số đơn/doanh thu/đã thu/còn nợ/lần chăm sóc gần nhất/hẹn, bảng đơn và liên kết sửa, tạo đơn chọn sẵn khách. Ghép lịch sử của C. ID sai chủ xử lý như không tồn tại. |
| [#34](https://github.com/ngynneyu/team_19_no_3/issues/34) · CV-T4-09 | C-BB-01 No9 Lịch sử và hẹn | Uyên (C) | 24/12/2026 | [#8](https://github.com/ngynneyu/team_19_no_3/issues/8), [#13](https://github.com/ngynneyu/team_19_no_3/issues/13) | Dùng route Vue riêng. Thêm/xóa lịch sử, kiểm 5 hình thức, nội dung, thời gian không ở tương lai, hẹn phải sau lần chăm sóc. Trong transaction chỉ lần mới nhất theo activity_at quyết định hẹn. Thử nhập lùi, hẹn trống và xóa lần mới nhất. |
| [#35](https://github.com/ngynneyu/team_19_no_3/issues/35) · CV-T4-10 | C-BB-03 No12 Tạo đơn | Uyên (C) | 27/12/2026 | [#9](https://github.com/ngynneyu/team_19_no_3/issues/9), [#32](https://github.com/ngynneyu/team_19_no_3/issues/32) | Ba bước. Khách đúng chủ, ngày không ở tương lai, một sản phẩm tự do, PHP tính số lượng × đơn giá. DH + 6 số theo user. Trạng thái 1/4 thu 0, 2 thu giữa 0 và tổng, 3 thu đủ. Đơn không hủy chuyển Lead và ghi converted_at cùng transaction. |
| [#37](https://github.com/ngynneyu/team_19_no_3/issues/37) · CV-T4-11 | C-BB-04 No13 Sửa đơn | Uyên (C) | 29/12/2026 | [#35](https://github.com/ngynneyu/team_19_no_3/issues/35) | Ba bước, giữ mã, kiểm lại quyền đơn và khách, tính lại tiền, thử đổi từ hủy sang không hủy cho Lead. Hủy không chuyển ngược. |
| [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) · CV-T4-12 | C-BB-02 No11 Lọc, tổng và xóa | Uyên (C) | 31/12/2026 | [#35](https://github.com/ngynneyu/team_19_no_3/issues/35), [#37](https://github.com/ngynneyu/team_19_no_3/issues/37), [#38](https://github.com/ngynneyu/team_19_no_3/issues/38) | Lọc khách, sản phẩm, nhiều trạng thái, khoảng ngày. Tổng doanh thu bỏ đơn hủy, đã thu, còn nợ trên toàn kết quả qua nhiều trang. Xóa đúng chủ, không đưa khách về Lead. |
| [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) · CV-T4-13 | Tích hợp, kiểm thử và nộp T4 | ALL · Hưng chủ trì | 03/01/2027 | [#28](https://github.com/ngynneyu/team_19_no_3/issues/28), [#29](https://github.com/ngynneyu/team_19_no_3/issues/29), [#30](https://github.com/ngynneyu/team_19_no_3/issues/30), [#31](https://github.com/ngynneyu/team_19_no_3/issues/31), [#32](https://github.com/ngynneyu/team_19_no_3/issues/32), [#33](https://github.com/ngynneyu/team_19_no_3/issues/33), [#34](https://github.com/ngynneyu/team_19_no_3/issues/34), [#35](https://github.com/ngynneyu/team_19_no_3/issues/35), [#36](https://github.com/ngynneyu/team_19_no_3/issues/36), [#37](https://github.com/ngynneyu/team_19_no_3/issues/37), [#38](https://github.com/ngynneyu/team_19_no_3/issues/38), [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) | Chạy lại T2 và toàn bộ T4. Đính kèm SQL cập nhật, PHP + Vue trên main, kiểm chứng nhận hai loại email và lỗi gửi, checklist A/B/C và danh sách lỗi còn lại có người xử lý. |

### T5 · 10/01/2027

[Bảng công việc BB](../../PROGRESS.md#t5--10012027) · [NC tùy chọn](#nc-tùy-chọn--7-điểm-khối-lượng)

[Milestone T5](https://github.com/ngynneyu/team_19_no_3/milestone/3) gồm 7 việc bắt buộc và 5 việc nâng cao tùy chọn. Vinh chủ trì kiểm thử [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) song song với Uyên đối soát SQL [#50](https://github.com/ngynneyu/team_19_no_3/issues/50). Khi cả hai đạt, Vinh diễn tập [#51](https://github.com/ngynneyu/team_19_no_3/issues/51) trước khi Hưng cùng nhóm nộp [#52](https://github.com/ngynneyu/team_19_no_3/issues/52).

| Issue · Mã | Công việc | Người nhận | Hạn | Phụ thuộc để nghiệm thu | Nghiệm thu |
|---|---|---|---|---|---|
| [#46](https://github.com/ngynneyu/team_19_no_3/issues/46) · CV-T5-01 | A-BB-06 No5 Hồ sơ | Hưng (A) | 05/01/2027 | [#28](https://github.com/ngynneyu/team_19_no_3/issues/28), [#29](https://github.com/ngynneyu/team_19_no_3/issues/29), [#31](https://github.com/ngynneyu/team_19_no_3/issues/31), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) | Chỉ sửa hồ sơ mình. Email cố định, đổi tên/ảnh và cập nhật header. Đổi mật khẩu kiểm mật khẩu cũ, quy tắc mới, xác nhận và khác cũ. Đổi session ID sau thành công. |
| [#47](https://github.com/ngynneyu/team_19_no_3/issues/47) · CV-T5-02 | C-BB-05 No14 Báo cáo | Uyên (C) | 06/01/2027 | [#38](https://github.com/ngynneyu/team_19_no_3/issues/38), [#39](https://github.com/ngynneyu/team_19_no_3/issues/39), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) | GET report.php trả JSON theo user. Mặc định 12 tháng, tối đa 24, không tương lai. Đủ 7 KPI và so sánh theo đề, công nợ tính hiện tại. Bảng tháng có cả tháng trống, giữ đúng lũy kế. Top 5 có tỷ trọng và link. Bỏ đơn hủy, đối chiếu SQL theo order_date. |
| [#48](https://github.com/ngynneyu/team_19_no_3/issues/48) · CV-T5-03 | C-BB-06 Home User Nhắc việc | Uyên (C) | 07/01/2027 | [#7](https://github.com/ngynneyu/team_19_no_3/issues/7), [#34](https://github.com/ngynneyu/team_19_no_3/issues/34), [#36](https://github.com/ngynneyu/team_19_no_3/issues/36), [#37](https://github.com/ngynneyu/team_19_no_3/issues/37), [#38](https://github.com/ngynneyu/team_19_no_3/issues/38), [#39](https://github.com/ngynneyu/team_19_no_3/issues/39), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) | Hưng ghép khối của Uyên. Tóm tắt số khách đến hạn/quá hạn, số đơn nợ và tiền nợ. Hẹn đến cuối hôm nay theo Asia/Ho_Chi_Minh, đơn trạng thái 1/2, mỗi bảng tối đa 10 dòng cũ nhất trước. Có thông báo rỗng, link chi tiết/sửa và xem tất cả đặt sẵn bộ lọc. |
| [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) · CV-T5-04 | Kiểm thử toàn hệ thống | ALL · Vinh chủ trì | 08/01/2027 | [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#46](https://github.com/ngynneyu/team_19_no_3/issues/46), [#47](https://github.com/ngynneyu/team_19_no_3/issues/47), [#48](https://github.com/ngynneyu/team_19_no_3/issues/48) | Vinh tổng hợp kết quả review vòng A→C, B→A, C→B. User thứ hai đổi ID trong URL/request ở xem, sửa, xóa khách/đơn, chăm sóc và báo cáo. Không lộ hay thay đổi dữ liệu chéo. Kiểm lại ca khóa giữa phiên và lỗi mail. |
| [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) · CV-T5-05 | SQL cuối và đối soát | Uyên (C) | 08/01/2027 | [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#47](https://github.com/ngynneyu/team_19_no_3/issues/47), [#48](https://github.com/ngynneyu/team_19_no_3/issues/48) | Import mới, so sánh kết quả với SQL độc lập cho hai user. Ví dụ một đơn 2 × 100.000 đã thu 50.000 và một đơn hủy cùng kỳ, kỳ vọng doanh thu 200.000, đã thu 50.000, nợ 150.000. Đối chiếu No9, No11, No14 và Home với tập dữ liệu tương ứng. |
| [#51](https://github.com/ngynneyu/team_19_no_3/issues/51) · CV-T5-06 | README và diễn tập trên ba máy | Vinh (B) | 09/01/2027 | [#49](https://github.com/ngynneyu/team_19_no_3/issues/49), [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) | README có cách cài/chạy, import và tài khoản demo. Chạy lại từ clone mới theo hướng dẫn. Demo tạo khách → đơn chuyển Lead → chăm sóc → báo cáo/nhắc việc. Lưu kết quả và sửa lỗi trước nộp. |
| [#52](https://github.com/ngynneyu/team_19_no_3/issues/52) · CV-T5-07 | Báo cáo, đóng góp và nộp cuối | ALL · Hưng chủ trì | 10/01/2027 | [#49](https://github.com/ngynneyu/team_19_no_3/issues/49), [#50](https://github.com/ngynneyu/team_19_no_3/issues/50), [#51](https://github.com/ngynneyu/team_19_no_3/issues/51) | Chốt mã, SQL mẫu, hướng dẫn, tài khoản demo, checklist BB/NC theo A/B/C, kết quả kiểm thử, báo cáo và đóng góp từng người kèm PR. Ba người giải thích phần mình và phần đã review. Nộp tại cùng repo, nhánh main. |

### NC tùy chọn · 7 điểm khối lượng

Cả 5 issue NC đã có người nhận. Chỉ triển khai khi BB của người phụ trách đã ghép vào `main` và nhóm đã xác nhận BB ổn định tại [#49](https://github.com/ngynneyu/team_19_no_3/issues/49). Mốc 10/01/2027 là ngày chốt T5. NC không chặn nộp BB tại [#52](https://github.com/ngynneyu/team_19_no_3/issues/52). Nếu bỏ qua, ghi “Không thực hiện” trong checklist cuối.

| Issue · Mã | Công việc | Người nhận | Mốc nhóm | Phụ thuộc để nghiệm thu | Nghiệm thu |
|---|---|---|---|---|---|
| [#41](https://github.com/ngynneyu/team_19_no_3/issues/41) · A-NC-01 | Batch dọn tài khoản · 1 điểm | Hưng (A) | 10/01/2027 | [#28](https://github.com/ngynneyu/team_19_no_3/issues/28), [#29](https://github.com/ngynneyu/team_19_no_3/issues/29), [#31](https://github.com/ngynneyu/team_19_no_3/issues/31), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#46](https://github.com/ngynneyu/team_19_no_3/issues/46), [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) | CLI mỗi giờ, chỉ xóa user chưa kích hoạt quá một ngày cùng avatar, ghi log. |
| [#42](https://github.com/ngynneyu/team_19_no_3/issues/42) · B-NC-01 | No6 Export CSV · 1 điểm | Vinh (B) | 10/01/2027 | [#36](https://github.com/ngynneyu/team_19_no_3/issues/36), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) | Toàn bộ kết quả theo bộ lọc và đúng chủ, BOM và chống CSV injection. |
| [#43](https://github.com/ngynneyu/team_19_no_3/issues/43) · B-NC-02 | No10 Import CSV · 3 điểm | Vinh (B) | 10/01/2027 | [#32](https://github.com/ngynneyu/team_19_no_3/issues/32), [#33](https://github.com/ngynneyu/team_19_no_3/issues/33), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#42](https://github.com/ngynneyu/team_19_no_3/issues/42), [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) | File ≤2 MB, tối đa 1.000 dòng dữ liệu, xem trước, kiểm từng dòng và trùng tệp/DB đúng user, bỏ qua hoặc cập nhật, transaction và thống kê. |
| [#44](https://github.com/ngynneyu/team_19_no_3/issues/44) · C-NC-01 | No9 · Popup chăm sóc · 1 điểm | Uyên (C) | 10/01/2027 | [#34](https://github.com/ngynneyu/team_19_no_3/issues/34), [#38](https://github.com/ngynneyu/team_19_no_3/issues/38), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#47](https://github.com/ngynneyu/team_19_no_3/issues/47), [#48](https://github.com/ngynneyu/team_19_no_3/issues/48), [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) | Thay route thêm chăm sóc bằng popup, hiển thị lỗi tại chỗ và cập nhật lịch sử, hẹn không tải lại. |
| [#45](https://github.com/ngynneyu/team_19_no_3/issues/45) · C-NC-02 | No14 · Biểu đồ · 1 điểm | Uyên (C) | 10/01/2027 | [#38](https://github.com/ngynneyu/team_19_no_3/issues/38), [#39](https://github.com/ngynneyu/team_19_no_3/issues/39), [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), [#47](https://github.com/ngynneyu/team_19_no_3/issues/47), [#48](https://github.com/ngynneyu/team_19_no_3/issues/48), [#49](https://github.com/ngynneyu/team_19_no_3/issues/49), [#50](https://github.com/ngynneyu/team_19_no_3/issues/50) | Bốn biểu đồ Chart.js 4 dùng cùng dữ liệu đã đối soát, đổi kỳ, xử lý tháng trống. |
