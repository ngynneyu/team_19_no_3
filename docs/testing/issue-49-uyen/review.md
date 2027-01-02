# Bản nháp bàn giao và review #49

## Review No6–9 gửi Vinh

- [#67 · No6](https://github.com/ngynneyu/team_19_no_3/pull/67). Dùng `B6-page`, `B6-filter`, `J1` và mẫu tiền hai chủ để kiểm tìm gần đúng, đổi trang, hẹn và tổng hợp. Xem riêng các dòng No6 còn mở trong [ma trận](cases.tsv).
- [#59 · No7](https://github.com/ngynneyu/team_19_no_3/pull/59). Xem `J1`, `B7-contact`, `B7-parallel` và script ca biên. Kiểm riêng ghi dữ liệu lúc xác nhận, xung đột lúc lưu, giới hạn và mã theo chủ.
- [#62 · No8](https://github.com/ngynneyu/team_19_no_3/pull/62). Xem `B8-1/2/3`, mã trùng và các biên tách riêng trong ma trận. Khi đổi thủ công về Lead, lấy quy tắc tại No8 mục 2.1 làm căn cứ cho `converted_at = NULL`.
- [#69 · No9](https://github.com/ngynneyu/team_19_no_3/pull/69). Xem `J1–J8b` và mẫu tiền. Các số liệu, lịch sử và đường dẫn No9 thuộc review Vinh. Quy tắc tính hẹn, ghi/xóa chăm sóc và chuyển Lead khi ghi đơn thuộc phần Uyên để Hưng kiểm.
- [#75 · Tổng hợp T4 của Vinh](https://github.com/ngynneyu/team_19_no_3/pull/75). Dùng hồ sơ lịch sử làm chỉ mục bước tái hiện. Ma trận #49 dùng kết quả mới trên SHA riêng ghi trong README.

## Review PR tổng hợp #49 gửi Vinh

Chưa thấy PR tổng hợp hoặc bình luận chốt SHA trên issue khi kiểm ngày 02/01. Vui lòng gắn bảng KT-01–08 có người thực hiện/review, SHA chạy, HTTP/SQL/ảnh, CI cùng SHA và trạng thái các ca lỗi hay thiếu. Mời Hưng đối chiếu KT-06/07 và phần Uyên trong KT-02/05/08. Cần liên kết review, phản hồi sau xử lý góp ý và xác nhận riêng của Hưng, Vinh, Uyên trước khi ghi BB ổn định. [Issue #49](https://github.com/ngynneyu/team_19_no_3/issues/49)

KT-01/03 cần Hưng bổ sung hoặc dẫn đến lần chạy phù hợp trên SHA nhóm chốt, Vinh review các mục: hai Home và phiên cũ, hai thư thật, token sai/hết hạn/đã dùng, giới hạn 5 lần/10 phút, cờ quên mật khẩu, hai reset đồng thời, lỗi gửi thư, đổi ảnh/mật khẩu và phiên cũ. Hồ sơ No5 có kết quả Vinh trên e646975 và các ca hồ sơ, phiên, mật khẩu. Lượt này kiểm lại các mục đó trên main; hai thư ngoài và xác nhận của Hưng vẫn chờ. [Bằng chứng No5](../issue-46-no5/PR-DRAFT.md). No5 hiện đã tự động chạy hai luồng kích hoạt No3 → No4 và một lần đặt lại mật khẩu qua hộp thư local (ca 2 và 4), cũng như đổi mật khẩu/thu hồi phiên (ca 30–37). Chờ Hưng đối chiếu luồng nhận mail ngoài và các nhánh quên mật khẩu/rollback theo #49. [Log No5](profile.txt). Bằng chứng T4 chỉ dùng để truy vết. [Hồ sơ #40](../issue-40-uyen/t4-3012.md)

## Nội dung dán vào mô tả PR theo #40

> CV-T5-04 / #49 · Phần kiểm của Uyên ngày 02/01/2027. SHA chạy tạm `bd5b78ae7b7787cb6b8057ff044834c1e3639c70`, chờ Vinh chốt SHA chung. Dùng Vue/Chromium → PHP 8.6.0 → MariaDB 10.4.32 riêng, FK bật, giờ Việt Nam và dữ liệu giả hai chủ cùng mã.
>
> Bảng kết quả, lệnh chạy, HTTP/SQL và ảnh nằm trong `docs/testing/issue-49-uyen/`. Uyên đạt 32/32 nhóm trong phạm vi trực tiếp; toàn bảng đạt 32/36, bốn nhóm chờ Hưng ở KT-01/03/08. Home chạy lại 51/51 sau sửa selector No5 trong test riêng 66bbd20. Tích hợp SQL 05 chạy lại 60/60, SQL riêng 31/31, sau sửa thu stdout trong commit runner 4264cca; mã ứng dụng vẫn là bd5b78a. Đối chiếu số lượng theo KT trong README và các ca còn mở trong ma trận. CI đúng SHA có 5/5 job xanh. Vinh xem review No6–9, Hưng đối chiếu chăm sóc, đơn, No14 và Home. Vinh gắn hồ sơ Hưng và tổng hợp xác nhận ba người. Trạng thái BB đang chờ các ca còn mở, review và chạy lại trên SHA chung.
