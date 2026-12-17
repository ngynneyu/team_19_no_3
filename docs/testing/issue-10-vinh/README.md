# Issue #10 · Nghiệm thu No6 và tổng hợp ba máy của Vinh (B)

Kiểm tra ngày 16/12/2026, thử bổ sung ngày 17/12/2026 · Người kiểm tra Vũ Khắc Huy Vinh (B) · [CV-T2-08](https://github.com/ngynneyu/team_19_no_3/issues/10) · Bản chạy [`main` tại `db89151`](https://github.com/ngynneyu/team_19_no_3/commit/db891514750b973a48a949c44e21fcaedd5ac230)

## 1. Tổng hợp minh chứng từ ba máy

Cả ba máy đã xác nhận CH-02 với PHP 8.6.0, Node.js 26.14.0, npm 11.21.3, Vue 3.5.47 và Vite 8.4.1. Báo cáo tại #3 ghi nhận cài phụ thuộc, build, mở Vue và kết nối PDO trên từng máy. Bảng dưới ghi riêng phiên bản và nội dung kiểm thử nghiệp vụ mà mỗi thành viên đã công bố. [Tổng hợp CH-02](https://github.com/ngynneyu/team_19_no_3/issues/3#issuecomment-7652488915)

| Thành viên | Môi trường DB đã báo cáo | Minh chứng nghiệp vụ mới nhất đã đối chiếu |
| --- | --- | --- |
| Hưng (A) | MySQL Community 8.4, PHP built-in server theo CH-02 | Ngày 17/12, Hưng báo đã chạy KT-01 trên `db89151` với DB thử cô lập. Auth 11/11, logout 6/6, frontend 25/25, PHP lint 16 tệp và Vue build đạt. Hưng đã duyệt hồ sơ của Uyên. [CH-02](https://github.com/ngynneyu/team_19_no_3/issues/3#issuecomment-7665580759) · [Kết quả KT-01 tại #10](https://github.com/ngynneyu/team_19_no_3/issues/10#issuecomment-7794516576) · [Hưng duyệt PR #26](https://github.com/ngynneyu/team_19_no_3/pull/26#pullrequestreview-6364568609) |
| Vinh (B) | MariaDB 10.4.32 ở CH-02. MySQL 8.4.13 trong Docker riêng cho lượt này | Chạy từ clone sạch `db89151` trên máy Vinh. Home → No6 → PHP → MySQL đạt với hai User, gồm kiểm tra chủ dữ liệu, sai vai trò và đăng xuất. Kết quả chi tiết ở mục 2–4. [CH-02](https://github.com/ngynneyu/team_19_no_3/issues/3#issuecomment-7649154700) · [Nghiệm thu No6 trước đó](https://github.com/ngynneyu/team_19_no_3/issues/8#issuecomment-7736277332) |
| Uyên (C) | MariaDB 10.4.32 | Clone sạch `089fee5`. Nạp SQL vào schema trống, demo No11, kiểm tra No6 và đối chiếu KT-02 đạt 28/28 ca. Hồ sơ đã merge qua PR #26. [CH-02](https://github.com/ngynneyu/team_19_no_3/issues/3#issuecomment-7645529850) · [Kết quả tại #10](https://github.com/ngynneyu/team_19_no_3/issues/10#issuecomment-7757395699) · [Hồ sơ của Uyên](../issue-10-uyen/README.md) |

Hưng và Vinh có kết quả trên `db89151`. Minh chứng của Uyên hiện ở `089fee5`. Bảng sẽ cập nhật sau khi Hưng chốt commit demo và có kết quả của cả ba máy trên commit đó. Các issue phụ thuộc #3, #4, #5, #6, #7, #8, #9, #11, #12 và #13 đều đã đóng tại thời điểm đối chiếu. [Phụ thuộc của issue #10](https://github.com/ngynneyu/team_19_no_3/issues/10)

## 2. Chạy Vue và API từ clone sạch

Dùng PHP 8.6.0 và Node.js 26.14.0. Bật `PDO`, `pdo_mysql`, `mbstring`, `fileinfo`, `openssl` và `session`. Từ thư mục muốn đặt bản chạy thử, clone repo và xác nhận commit. [Hướng dẫn chạy](../../../README.md)

```powershell
git clone https://github.com/ngynneyu/team_19_no_3.git crm-t2-demo
Set-Location crm-t2-demo
git switch --detach db891514750b973a48a949c44e21fcaedd5ac230
git status --short
git rev-parse --short HEAD
```

Trên máy Vinh, DB thử `final_course` có 0 bảng trước khi import. Thứ tự là `01_admins_users.sql` → `02_customers.sql` → test 02 → `03_orders_activities.sql` → test 03 → test 04. Ba bộ SQL đều đạt. Sau import có **1 Admin, 4 User, 48 khách, 96 đơn và 48 lượt chăm sóc**, FK bật. Hai User hoạt động có 24 khách, 48 đơn và 24 lượt chăm sóc mỗi người. [Hướng dẫn DB](../../../database/README.md) · [Dữ liệu chuẩn để đối chiếu](../../../database/04_integration.md)

Chạy PHP và Vue trên cùng hostname `127.0.0.1`. Vue gọi API ở cổng 8000 theo `src/services/api.js`.

```powershell
# Terminal PHP, từ gốc clone
php -S 127.0.0.1:8000 -t final-api
```

```powershell
# Terminal Vue, từ gốc clone
Set-Location final-frontend
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

Mở `http://127.0.0.1:5173/`, đăng nhập bằng một trong hai User hoạt động trong tệp seed 01 và chọn **Khách hàng** từ menu Home. Endpoint đối chiếu là `GET /app/controller/customers.php?q=...`. [Tài khoản và vai trò trong dữ liệu mẫu](../../../database/04_integration.md)

## 3. No6 và kịch bản demo của Vinh

Mỗi User thực hiện lại các bước từ Home. Cột thực tế đối chiếu số dòng và tên khách trên Vue với API, rồi so ID của API với SQL lấy theo đúng chủ sở hữu và `id DESC`.

| Từ khóa hoặc thao tác | Mong đợi User 1 / User 2 | Thực tế User 1 / User 2 |
| --- | --- | --- |
| Từ khóa trống hoặc toàn dấu cách | 24 / 24 khách | 24 / 24, ID 24 → 1 / 48 → 25 |
| Mã một phần `KH0000` | 9 / 3 | 9 / 3 |
| Mã trùng `KH00001` | ID 1 / 25 | ID 1 · Nguyễn Văn An / ID 25 · Nguyễn Hải An |
| Tên có dấu `Đặng` | ID 3 / 27 | ID 3 · Đặng Hoàng Phúc / ID 27 · Đặng Minh Phúc |
| `Nguyễn Văn An` / `Nguyễn Hải An` | Lần lượt 1/0 và 0/1 dòng | 1/0 và 0/1 dòng |
| Email `customer001@example.test` | ID 1 / 25 | ID 1 / 25 |
| Một phần email `customer001@` | ID 1 / 25 | API HTTP 200, Vue hiện 1 dòng mỗi User, ID API và SQL khớp 1 / 25 |
| Số điện thoại `0900000001` | ID 1 / 25 | ID 1 / 25 |
| Một phần SĐT `900000001` | ID 1 / 25 | API HTTP 200, Vue hiện 1 dòng mỗi User, ID API và SQL khớp 1 / 25 |
| `KH00002`, khách chưa có đơn | ID 2 / 26 | ID 2 / 26 |
| `KH-KHONG-CO-04` | 0 / 0 | 0 / 0 |
| Xóa từ khóa | 24 / 24 | 24 / 24. Liên hệ NULL hiển thị bằng dấu — |
| Tìm `KH00001` và gửi `user_id` của tài khoản kia | Chỉ trả ID 1 / 25 theo phiên | ID 1 / 25 ở cả hai chiều |

**Xác nhận dữ liệu đến từ DB thử.** Trên MySQL riêng, đổi tạm tên khách ID 1 của User 1 thành `Khach kiem thu T2`. Tìm lại `KH00001` cho thấy SQL, API và Vue cùng trả tên mới. Trong lúc đó User 2 vẫn chỉ nhận ID 25 với tên Nguyễn Hải An. Sau khi khôi phục tên, API và Vue lại trả Nguyễn Văn An cho User 1. DB vẫn có 48 khách và dấu thời gian `updated` của khách ID 1 giữ đúng giá trị ban đầu.

Lượt thử bổ sung ngày 17/12 dùng `LIKE '%customer001@%'` trên cột email và `LIKE '%900000001%'` trên cột SĐT, với điều kiện `user_id` của từng User. Từ khóa SĐT bỏ số 0 ở đầu để kiểm tra tìm một phần. [Kết quả SQL, HTTP và Vue của bốn lượt thử](no6-partial-search.tsv)

**Thứ tự demo** — Mở No6 từ Home User 1, tìm lần lượt theo mã, tên, một phần email và một phần SĐT. Xóa từ khóa để trở về 24 dòng. Đăng xuất và mở lại URL cũ để thấy form đăng nhập. Đăng nhập User 2 và tìm lại `KH00001` để đối chiếu khách trùng mã thuộc người khác.

Để đối chiếu trực tiếp bằng phiên đang mở, chạy đoạn sau trong Console của trang Vue. Với User 1 đặt `ownerFromUrl` là 2, với User 2 đặt là 1. Sau khi bấm Logout, chạy lại từ màn hình đăng nhập. Console chỉ in mã HTTP, lý do từ chối và ID khách.

```javascript
(async () => {
  const ownerFromUrl = '2'
  const query = new URLSearchParams({ q: 'KH00001', user_id: ownerFromUrl })
  const response = await fetch('http://127.0.0.1:8000/app/controller/customers.php?' + query, {
    credentials: 'include',
  })
  const payload = await response.json()
  console.log({
    status: response.status,
    reason: payload.errors?.reason,
    ids: payload.data?.items.map(item => item.id),
  })
})()
```

Ảnh từ Chrome trên bản `db89151`, dùng khách mẫu và chỉ hiển thị màn hình No6. [User 1 tìm KH00001](u1-kh00001.png) · [User 2 tìm KH00001](u2-kh00001.png)

## 4. Kiểm thử hồi quy và lịch sử review PR #24 (issue #7)

Bảng dưới ghi nhận kiểm thử hồi quy của Vinh trên bản ghép `db89151`. Lượt Vinh review hồ sơ nghiệm thu KT-01 của Hưng cho issue #10 còn chờ PR của Hưng. [Kết quả Hưng đã báo tại #10](https://github.com/ngynneyu/team_19_no_3/issues/10#issuecomment-7794516576)

| Ca trên bản ghép | Mong đợi | Thực tế trên máy Vinh |
| --- | --- | --- |
| Chưa đăng nhập gọi `customers.php` | 403 `session_required` | HTTP 403, `errors.reason = session_required` |
| Admin gọi trực tiếp No6, No11 hoặc mở `#customers` | Cả hai API trả 403 `wrong_role`. URL bảo vệ đưa về đăng nhập | Cả hai API trả 403 `wrong_role`. Chrome hiện form đăng nhập khi mở `#customers` |
| User đang hoạt động mở URL `#users` của Admin | Về màn hình đăng nhập | Chrome chuyển về form đăng nhập |
| User chưa kích hoạt và User bị khóa đăng nhập | HTTP 403, lời nhắc tương ứng trên form | Cả hai trả 403. Form phân biệt “chưa được kích hoạt” và “đã bị khóa” |
| User đang ở No6 bấm Logout, dùng Back, tải lại hoặc mở URL cũ | POST logout 200, trình duyệt về form. API thiếu cookie hoặc dùng cookie cũ trả 403 `session_required` | POST trả 200, cả ba thao tác đều hiện form. Hai lượt gọi API đều trả 403 `session_required` |
| Admin bấm Logout từ Home rồi tải lại | Về form đăng nhập. Phiên Admin cũ bị từ chối | Chrome hiện form. Test API với cookie cũ nhận 401 từ `session.php` |
| Đăng nhập lại sau logout | Phiên mới truy cập No6 và đọc đúng khách của User | User 1 có phiên mới và tìm `KH00001` được ID 1 |

Các lỗi dưới đây thuộc lần Vinh review PR #24 cho issue #7. Hưng đã sửa và Vinh đã kiểm tra lại trước khi duyệt PR đó.

| Lỗi đã ghi nhận | Bước kiểm tra | Người sửa và kết quả thử lại |
| --- | --- | --- |
| Home hiện lại do phản hồi phiên cũ | Giữ phản hồi `GET session.php` đến sau POST logout | Hưng sửa trong `429fa6d`. Chrome giữ form đăng nhập, lần đọc phiên mới trả 401 |
| User có ảnh hợp lệ vẫn hiện icon mặc định | Chạy PHP và Vue khác cổng, mở Home bằng User có ảnh | Hưng sửa trong `429fa6d`. Chrome nhận ảnh từ PHP, User thiếu ảnh hiển thị icon mặc định |
| Probe PHP còn trên đĩa khi kiểm tra HTTP thất bại | Chạy test logout với đường dẫn HTTP thử trả 404 | Hưng sửa trong `429fa6d`. Tệp tạm được dọn ở cả ca thành công và thất bại |

[Review yêu cầu sửa](https://github.com/ngynneyu/team_19_no_3/pull/24#pullrequestreview-6350239096) · [Review sau khi chạy lại tại `cbca0d8`](https://github.com/ngynneyu/team_19_no_3/pull/24#pullrequestreview-6351684645)

Kiểm tra mã trên clone `db89151` đạt **17/17 tệp PHP lint**, **12/12 ca helper PHP**, **25/25 test frontend** và **Vue build thành công**. Chạy thêm **11/11 ca auth** và **6/6 ca logout** trên DB thử riêng. GitHub Actions của cùng commit đạt cả PHP và Vue. [PHP CI](https://github.com/ngynneyu/team_19_no_3/actions/runs/49717445885/job/153152536529) · [Vue CI](https://github.com/ngynneyu/team_19_no_3/actions/runs/49717445885/job/153152536936)

## 5. Bàn giao cho checkpoint

Phần Vinh có kết quả chạy Vue/API, No6, đối chiếu minh chứng ba máy và kịch bản demo. Phạm vi ghi nhận đạt là **No6 T2**. [Review của Uyên trên PR #27](https://github.com/ngynneyu/team_19_no_3/pull/27#issuecomment-7776059467)

- Vinh review hồ sơ KT-01 cho issue #10 khi Hưng mở PR, ghi ca lỗi và kết quả thử lại nếu phát hiện lỗi.
- Sau khi Hưng chốt commit demo và cả ba máy chạy trên cùng commit, Vinh cập nhật bảng tổng hợp và phối hợp gắn minh chứng vào `PROGRESS.md` để nhóm xác nhận T2-01.
- Hưng chủ trì xác nhận demo chung và ghi minh chứng T2-02 sau khi đại diện nhóm nộp link repo cùng nhánh `main` cho giảng viên. [Issue #10](https://github.com/ngynneyu/team_19_no_3/issues/10) · [Quy định nộp](../../requirements/lecturer-note.md)
