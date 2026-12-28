# T4 · Bàn giao SQL, chăm sóc, đơn hàng và kiểm chéo khách hàng

Refs #40

**Issue** [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) · **SHA đã kiểm** `647572154f366c2882e926d3c06a944b13fdd61a` (SHA nền + bản sửa No13 local, chờ Hưng chốt) · **Người review** Hưng, chưa review bản nháp này

**Môi trường** PHP 8.6.0 / DB thử MariaDB 10.4.32 / Node 26.14.0 / Vue 3.5.47 / Windows / Chromium

**URL trình duyệt và API** `http://127.0.0.1:5173/` và `http://127.0.0.1:18351/app/controller/`, PHP thứ hai 18352, lượt T2 dùng 8000

**Cách chuẩn bị dữ liệu, chạy và dọn test** [Clone sạch, chạy từng lượt](README.md), [SQL mới hoặc nâng cấp](../../../database/README.md#bàn-giao-sql-ở-t4). Instance riêng 33355, FK bật, so dấu trước khi ghi. Seed T2 trước fixture. Dọn theo chủ thử, kiểm lại số dòng rồi hủy instance.

Codex kiểm local cho Uyên ngày 27/12/2026. Bảng bám 4 việc, 7 điều kiện tích hợp và 3 điều kiện bằng chứng của issue. Kết quả của một máy không thay phê duyệt của nhóm.

| Ca | Dữ liệu và bước thực hiện | Mong đợi | Thực tế trên Vue, HTTP và DB | Kết quả và minh chứng |
|---|---|---|---|---|
| 1 · Hưng/Vinh xác nhận | Hưng chốt main, tổng hợp A/B/C, demo No1–4 và mail | Hai thư thật, lỗi gửi, đủ PR và review | C chạy Home, logout, khóa/mở và ràng buộc No2. Chưa có kết quả xác nhận của A/B trong lượt này | Chờ Hưng và Vinh · [P-lock](acceptance.txt) |
| 2 · Uyên kiểm chéo Vinh | No6–9, route và client, tìm một phần liên hệ | Đúng chủ, bộ lọc, 6 thẻ, liên kết và xóa | B 9/9, thêm 201, cập nhật 200, trùng 422, sai chủ 404, còn đơn 409 | [Đạt trên máy Uyên](VINH.md), Vinh ghi kết quả riêng |
| 3 · Uyên trực tiếp | SQL, BB No9, No11–13, chuyển Lead, kiểm tiền và hẹn | Đúng mốc và đúng quyền | No11 87/87, No12/13 132/132, C 4/4, J 16/16 | [Đạt local](RESULTS.md) · [Demo](DEMO.md) |
| 4 · Uyên trực tiếp | Clone sạch, SOURCE 01→02→test 02→03→test 03→04. Dựng riêng #4 rồi nâng cấp | FK 1, đúng seed và chỉ thêm phiên bản | 1/4/48/96/48. Hai DB đúng kiểu cột, 031 giữ toàn bộ dữ liệu cũ | [Đạt DB0–4](acceptance.txt) · [SQL](reconcile.sql) |
| 5 · KT-01/02 · Uyên trực tiếp và giao A/B | #10, 2 User, hai tab, đổi ID, mất phiên, khóa/mở | Home đúng vai, không lộ dữ liệu hoặc ghi chéo | T2 5/5. 401 phiên, 403 nghiệp vụ, 404 sai chủ, 422 chọn khách, 409 marker lệch. Hai phiên cũ bị thu hồi, phiên mới 200 | [P 7/7](acceptance.txt), [No11 61–81](regression.txt) |
| 6 · KT-03 · Hưng/Vinh xác nhận | Link sai, hết hạn, dùng lại, reset lặp, giới hạn phiên, hai Admin và lỗi gửi | Dọn đăng ký lỗi, giữ mật khẩu và cờ khi reset lỗi | Chưa chạy bởi C. CI nội bộ không xác nhận thư ngoài | Chờ Hưng cung cấp minh chứng và Vinh kiểm |
| 7 · KT-04/05 · Uyên trực tiếp và kiểm chéo Vinh | Chuẩn hóa, hai phiên tạo đồng thời, giả tiền, biên thu, thử xóa | Không trùng mã, server tính lại, chặn sai quan hệ | KH00002/3, DH000052/53. Thu 0, bằng hoặc vượt tổng khi thu một phần bị chặn. 409 và 200 theo quan hệ. [No13 hai tab](RESULTS.md#no13-và-hai-tab) lưu 60.000, bản cũ 70.000 bị chặn 409. Mất mạng giữ nháp, tải lại thấy 60.000. [Hai phiên sửa ghi chú](final-check.txt) chỉ một lần ghi thành công | [B7, B6, P-lock](VINH.md), [No12/13 sau sửa](no13-fix.txt) đạt |
| 8 · KT-06 · Uyên trực tiếp | No7 → No6 → No9 → No12 → No13, A/B/C/D/E, hủy/xóa | 200.000 thu 50.000 rồi 75.000, một lần chuyển, khôi phục hẹn | Nợ 150.000 → 125.000. B,A,C → B,A → D,B,A. Xóa D rồi B trả A. Xóa hết hẹn NULL. Hủy và xóa giữ loại 2 | [J 16/16](RESULTS.md), chờ demo chung |
| 9 · KT-07 No11 · Uyên trực tiếp | Tập A/B cùng mã, 2 rồi 23 đơn, đổi 10/20, lọc | 22 đơn hợp lệ, tổng độc lập trang | A 2.300.000/50.000/2.250.000. B 1.920.000/40.000/1.880.000. Đủ ID và tiền | [M 29/29, S 2/2](recheck.txt) · [so ba lớp](RESULTS.md) |
| 10 · Cả nhóm | Đối chiếu PHP/Vue/SQL, checklist và lỗi trên main | Hồ sơ ghép đủ A/B/C | 12 PR chức năng đã ghép, hồ sơ C ở local | [Danh sách lỗi và phạm vi](RESULTS.md), Hưng tổng hợp sau review |
| 11 · Cả nhóm | Vinh kiểm Hưng, Uyên kiểm Vinh, Hưng kiểm Uyên | Đủ ba máy, cùng SHA chốt, link main và hồ sơ | Đã kiểm B trên SHA đề xuất, chưa xác nhận hai vòng còn lại hoặc nộp | [Review B](VINH.md) · [Yêu cầu nộp](../../requirements/lecturer-note.md) |
| 12 · Uyên trực tiếp | Lint, PHP, npm ci, node test, build, CI, trình duyệt thật | Không lỗi | 50 tệp, 116+29+3 PHP, 320 Node, build đạt, main CI 5/5 | [Đạt local](final-check.txt) · [CI main](https://github.com/ngynneyu/team_19_no_3/actions/runs/52118686439) |
| 13 · Uyên trực tiếp | Ghi phiên bản, giờ, ca, dữ liệu, ảnh, HTTP, SQL và lần chạy lại | Tái hiện được, che dữ liệu riêng | [Ảnh](DEMO.md), log chọn lọc, tệp chỉ đọc, ghi cả lỗi bộ kiểm tra đã sửa | [Đủ phần C để review](README.md) |
| 14 · Cả nhóm | Cập nhật PROGRESS, xác nhận ba người và bộ nộp | Có xác nhận trên SHA chốt | [PROGRESS](../../../PROGRESS.md) đã sửa local, ô chung để mở | Chờ cả ba xác nhận, Hưng quyết định đóng |

**Lệnh kiểm tra và số ca đạt/tổng** · [Log nháp sau sửa No13, NO40 69/69](final-check.txt) · [PowerShell đầy đủ](README.md). `php -l` 50/50, `php tests/php/helpers.php` 116/116, hai suite chăm sóc 29/29 và 3/3. `npm ci`, `node --test --test-forbid-only "tests/**/*.test.js"` 320/320, `npm run build` đạt. `npm ci --prefix tests`, `node tests/no35.cjs` ba lượt với NO39+NO39_T2, NO37+NO35_IPV4 và NO40 như bảng. Các dòng có ca giao nhau.

**Phần chưa kiểm, lỗi còn lại và người xử lý** · [Theo dõi](RESULTS.md). Hưng chốt SHA, so nhãn blocked với 12/12 đã đóng, xác nhận #61 và #64 sau review DISMISSED, cung cấp KT-03. Vinh kiểm Hưng và xác nhận B. Nhóm ghép hồ sơ, chạy lại trên bản cuối trước khi đóng.

## Đoạn bàn giao để Hưng tổng hợp

Uyên gửi phần C của #40 trên nền `6475721` kèm [bản sửa No13](RESULTS.md#no13-và-hai-tab) chặn ghi đè từ tab cũ. Nhờ Hưng review luồng tải lại sau HTTP 409. SQL gốc và nâng cấp đạt, hai User đều đúng 9.360.000 / 3.960.000 / 5.400.000. T2 5/5, No11 87/87, No12/13 132/132, [bổ sung 69/69](final-check.txt) gồm kiểm chéo B. [Biên bản máy Uyên](README.md) có ảnh, SQL, [demo hai lượt](DEMO.md) và danh sách còn mở. Nhờ Hưng xác nhận phần sau review #61/#64, chốt SHA, kiểm C và tổng hợp thư thật, kết quả ba máy. Chưa xác nhận nộp hoặc đóng #40.
