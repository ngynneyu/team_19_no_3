# Bản nháp bàn giao và review #49

## Review No6–9 gửi Vinh

- [#67 · No6](https://github.com/ngynneyu/team_19_no_3/pull/67). Dùng `B6-page`, `B6-filter`, `J1` và mẫu tiền hai chủ để kiểm tìm gần đúng, đổi trang, hẹn và tổng hợp. Xem riêng các dòng No6 còn mở trong [ma trận](cases.tsv).
- [#59 · No7](https://github.com/ngynneyu/team_19_no_3/pull/59). Xem `J1`, `B7-contact`, `B7-parallel` và script ca biên. Kiểm riêng ghi dữ liệu lúc xác nhận, xung đột lúc lưu, giới hạn và mã theo chủ.
- [#62 · No8](https://github.com/ngynneyu/team_19_no_3/pull/62). Xem `B8-1/2/3`, mã trùng và các biên tách riêng trong ma trận. Khi đổi thủ công về Lead, lấy quy tắc tại No8 mục 2.1 làm căn cứ cho `converted_at = NULL`.
- [#69 · No9](https://github.com/ngynneyu/team_19_no_3/pull/69). Xem `J1–J8b` và mẫu tiền. Các số liệu, lịch sử và đường dẫn No9 thuộc review Vinh. Quy tắc tính hẹn, ghi/xóa chăm sóc và chuyển Lead khi ghi đơn thuộc phần Uyên để Hưng kiểm.
- [#75 · Tổng hợp T4 của Vinh](https://github.com/ngynneyu/team_19_no_3/pull/75). Dùng hồ sơ lịch sử làm chỉ mục bước tái hiện. Ma trận #49 dùng kết quả mới trên SHA riêng ghi trong README.

## Review PR tổng hợp #49 gửi Vinh

Đã đối chiếu PR #83 tại head bf46caf. Bảng KT-01–08, nguồn HTTP/SQL, hai sửa đổi test và CI đúng SHA nền bd5b78a đã có. Cần bổ sung xác nhận của Hưng cho KT-01/03/08, ghi riêng thư thật T4 và các lượt SMTP nội bộ trên SHA nền. Xem [đối chiếu nguồn và lượt chạy lại](pr83-review.md). Mời Hưng đối chiếu KT-06/07 và phần Uyên trong KT-02/05/08. Cần liên kết review, phản hồi sau xử lý góp ý và xác nhận riêng của Hưng, Vinh, Uyên trước khi ghi BB ổn định. [Issue #49](https://github.com/ngynneyu/team_19_no_3/issues/49)

KT-03 dùng hai thư Gmail thật Uyên kiểm hộ Hưng trên 18cb892 ở T4 và CI 356/356 trên SHA nền cho các nhánh SMTP nội bộ. No5 có lượt Vinh 81/81 và 62/62 cùng review #81. Còn chờ Hưng xác nhận phần A về phiên, No5 và đồng kiểm KT-08 tại #49. [Đối chiếu nguồn](pr83-review.md).

## Nội dung dán vào mô tả PR theo #40

> CV-T5-04 / #49 · Phần kiểm của Uyên ngày 02/01/2027. SHA mã ứng dụng `bd5b78ae7b7787cb6b8057ff044834c1e3639c70`, mốc nghiệm thu ghi trong PR #83. Dùng Vue/Chromium → PHP 8.6.0 → MariaDB 10.4.32 riêng, FK bật, giờ Việt Nam và dữ liệu giả hai chủ cùng mã.
>
> Bảng kết quả, lệnh chạy, HTTP/SQL và ảnh nằm trong `docs/testing/issue-49-uyen/`. Uyên đạt 32/32 nhóm trong phạm vi trực tiếp; toàn bảng đạt 33/36, gồm mục thư thật KT-03 do Uyên kiểm hộ Hưng. Ba nhóm chờ xác nhận KT-01, No5 và KT-08. Home chạy lại 51/51 sau sửa selector No5 trong test riêng 66bbd20. Tích hợp SQL 05 chạy lại 60/60, SQL riêng 31/31, sau sửa thu stdout trong commit runner 4264cca; mã ứng dụng vẫn là bd5b78a. Đối chiếu số lượng theo KT trong README và các ca còn mở trong ma trận. CI đúng SHA có 5/5 job xanh. Vinh xem review No6–9, Hưng đối chiếu chăm sóc, đơn, No14 và Home. Vinh gắn hồ sơ Hưng và tổng hợp xác nhận ba người. Trạng thái BB đang chờ xác nhận ba người và review PR tổng hợp.
