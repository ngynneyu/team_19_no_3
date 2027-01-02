# #49 · Điều tra thu thập bằng chứng SQL 05

Ngày 02/01/2027, Windows, Node 26.14.0 và MariaDB 10.4.32. Môi trường cô lập theo runner No50.

## Hai dấu hiệu

- [Lượt đầu](integrated.txt) dừng sau KT06-3 vì parser không nhận được dòng tiêu đề. Khi stdout rỗng, dòng đầu khi tách chuỗi cũng rỗng, nên parser truy cập `fields.length` khi chưa có trường.
- [Lượt chạy lại cũ](integrated-retry.txt) dừng trong xác minh dấu DB trước thao tác tiếp theo. CLI trả chuỗi rỗng. Khi lấy phần đường dẫn, `realpathSync('')` phân giải thành thư mục hiện hành. Đường dẫn này chỉ là hậu quả của dữ liệu đầu ra thiếu.

## Tái hiện và đối chứng

1. Lặp truy vấn đọc `SELECT 49005;` 600 lần với đường thu cũ. Lần thứ 110 trả chuỗi rỗng. Lỗi xuất hiện cả với truy vấn không dùng SQL 05, các bảng chăm sóc hay trình duyệt.
2. Dùng bảng probe riêng để phân biệt SQL chưa chạy với SQL đã chạy nhưng mất kết quả. Gửi `INSERT` rồi `SELECT 49005` trong một lần gọi, đọc lại hàng vừa ghi qua kết nối CLI độc lập khi stdout rỗng. Giữ stdout qua pipe, thử hai cách cấp SQL qua stdin pipe và stdin tệp. Hai trường hợp rỗng đã xác minh hàng được commit, lần 100 cấp bằng tệp và lần 229 cấp bằng pipe. Cả hai tiến trình thoát 0, stderr rỗng. [Log thử stdin](sql05-probe.txt)
3. Giữ stdin pipe, xen kẽ mỗi cách 200 lần thu stdout qua pipe và qua tệp riêng. Chạy [probe A/B](sql05-stdout-probe.cjs) với `tests/no50/env.cjs` trước sửa tại `9faa64c` trên worktree thử. Dùng `node docs/testing/issue-49-uyen/sql05-stdout-probe.cjs --sql` từ gốc repo. Pipe mất 2/200 kết quả (cả hai hàng đã commit), tệp mất 0/200. Probe thoát 0 và dọn instance. [Log A/B](sql05-stdout-probe.txt)

## Phạm vi sửa

`tests/no50/env.cjs` cho mỗi lần gọi MySQL ghi stdout vào tệp mới rỗng trong thư mục thử có dấu sở hữu, đóng descriptor rồi đọc tệp. Giữ giới hạn tối đa 8 MiB, kiểm mã thoát, lỗi MySQL và điều kiện SQL/PHP cùng trỏ DB thử. Kiểm số trường của dấu DB trước khi phân giải đường dẫn. Tệp stdout được dọn cùng thư mục thử. Mỗi câu gửi một lần, kể cả câu ghi. SQL 05 và mã CRM giữ nguyên.

## Chạy lại đầy đủ

Commit bộ kiểm cục bộ: `4264cca8f33e4481dd9b2d43f84a6d40f5cfa63d`. Chạy riêng `node tests/no50.cjs --sql --upgrade` đạt 31/31 nhóm và thoát 0. [Log SQL CLI](sql05-cli-fixed.txt)

Từ gốc worktree, chạy `node tests/no50.cjs --integrated --upgrade --checks --t2 --shots`. Mã ứng dụng vẫn của bản `bd5b78a`; runner ghi HEAD hồ sơ `9faa64c` lúc dựng bản thử. Dấu SHA-256 của 94 tệp ứng dụng là `3b3e57ee8eddb5cf9aea2bce7f6bc0c1097b0584b524d0a0585beb2a89519d39` ở cả lần trước và lần chạy lại. Blob Git của runner đã sửa khi bắt đầu lượt chạy là `0c33714fc171ae88763ee64531fc646ca08101a6`. [Log tích hợp đầy đủ](integrated-sql05-fixed.txt)

Kết quả 60/60 nhóm, frontend 412/412 và build thành công, T2 5/5. KT-06 đủ 10 lần đối chiếu, bao gồm bước 4 từng dừng. SQL 05 khớp HTTP và Vue cho No6/9, No11, No14 và Home trên dữ liệu hai chủ. Runner thoát 0, khôi phục số dòng seed và dừng bốn tiến trình. [Các snapshot đã đối chiếu](sql05-samples.jsonl)
