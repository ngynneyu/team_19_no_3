# No14 · Bốn biểu đồ từ dữ liệu báo cáo

Refs #45

02/01/2027 · Bản nháp local trên `feature/45-report-charts` tại `c02cd29c3c7d1a2e85e0e520fdad5ca08bd49422`. Uyên phụ trách, Hưng review. [Biên bản và 15 ô](README.md) · [Sổ tiến độ](../../../PROGRESS.md).

Bổ sung hai biểu đồ cột nhóm và hai biểu đồ đường sau các thẻ No14. Kỳ rỗng vẫn giữ bảng và thông báo sẵn có. Thư viện Chart.js 4.4.1 được phục vụ từ bản build. Khi lỗi, nút thử lại chỉ dựng lại biểu đồ. [Mã biểu đồ](../../../final-frontend/src/components/ReportCharts.vue).

<a id="http"></a>
## Môi trường, HTTP và dữ liệu

Windows, PowerShell, PHP 8.6.0, MariaDB 10.4.32, Node 26.14.0, Playwright 1.66.1. Mở User → Báo cáo tại `http://127.0.0.1:5173/#reports`, chọn tháng `MM/YYYY`. Vue gửi `GET http://127.0.0.1:8000/app/controller/report.php?from=2026-12&to=2026-12` qua `api.getReport`. PHP dùng helper phiên hiện có. Bộ chạy xác minh DB thử `test47` qua CLI và PDO, gắn CORS đúng origin, nạp schema và seed theo thứ tự 01–04 rồi tạo fixture. Dọn DB, phiên và server sau lượt. [Lệnh chạy](README.md#chạy-lại).

Thành công 200 của User A trong tháng 12/2026. [Phản hồi đầy đủ trong mẫu pair-a](integrated/observations.json).

```json
{"success":true,"code":200,"message":"OK","data":{"months":["2026-12"],"new_customers":[0],"converted":[1],"total_customers":[1],"revenue":[2000000],"paid":[500000],"orders":[1],"kpi":{"total_customers":1,"new_customers":0,"converted":1,"conversion":null,"orders":1,"revenue":2000000,"paid":500000,"average":2000000,"debt":1500000,"debt_count":1,"change":{"total_customers":0,"new_customers":null,"revenue":null,"orders":null}},"top_customers":[{"id":64,"code":"KH00001","name":"Mẫu A 1","orders":1,"revenue":2000000,"share":100}]},"errors":{}}
```

```json
{"success":false,"code":422,"message":"Vui lòng kiểm tra kỳ báo cáo.","data":null,"errors":{"from":"Hãy chọn từ tháng.","to":"Hãy chọn đến tháng."}}
```

```json
{"success":false,"code":403,"message":"Vui lòng đăng nhập lại.","data":null,"errors":{"reason":"session_required"}}
```

```json
{"success":false,"code":403,"message":"Vui lòng đăng nhập bằng tài khoản User.","data":null,"errors":{"reason":"wrong_role"}}
```

<a id="kiem-thu"></a>
## Kết quả

| Kiểm tra | Kết quả |
|---|---|
| Main `c02cd29` | [CI 5/5](https://github.com/ngynneyu/team_19_no_3/actions/runs/53319890959) |
| Bản local | Lint hai tệp PHP báo cáo, helpers 116/116, PHP No14 73/73, Node (`--test-forbid-only`) 414/414, Vite build thành công |
| Hồi quy browser | #47 58/58 nhóm đạt trên máy local qua Vue → PHP → MariaDB (T2 5/5 chạy ở CI; máy local dùng Windows PowerShell 5.1 chưa cài `pwsh` nên không chạy cờ `--t2`) |
| #45 | 21/21 lượt, 95 dòng tháng, 570/570 điểm đối chiếu, 21/21 tổng No11. [Log và ca](integrated/checks.txt) |

<a id="kt-02"></a>
## KT-02 · Quyền và phiên

| Ca và bước thực hiện | Mong đợi và kết quả |
|---|---|
| Guest, logout, khóa tài khoản và thử phiên cũ sau mở khóa | Báo cáo 403 `session_required`, phiên khách 401. Không khôi phục phiên cũ khi mở khóa |
| Admin mở #reports | Báo cáo 403 `wrong_role`, phiên Admin vẫn còn |
| U1/U2 rồi A/B cùng mã, thêm `user_id` khác vào GET | Cả 21 lần GET đối chứng giữ đúng dữ liệu chủ phiên |
| Top 5 → No9 → Back, tráo ID khác chủ | Liên kết đúng, 404 cho ID khác chủ. GET và DELETE không làm đổi dữ liệu A/B. DB trước/sau trùng dấu |
| No12, No13 và No11 | Tạo, sửa, hủy và xóa cập nhật đúng kỳ, giữ ngày chuyển đổi. Từ chối thiếu CSRF và sai chủ |
| Đổi kỳ và tài khoản trong khi phản hồi còn chờ | Chỉ kỳ và phiên mới xuất hiện. Sau khi thả GET A, biểu đồ doanh thu giữ 1,25 triệu của B |

<a id="kt-07"></a>
## KT-07 · SQL, JSON, Vue và canvas

| Ca | Dữ liệu và bước | Kết quả |
|---|---|---|
| seed-1/2, long-1/2 | U1 và U2 xem 12 tháng 02/2026–01/2027 và 24 tháng 02/2025–01/2027 | 432 điểm cùng giá trị, đúng tháng trống và lũy kế. No11 giữ 48 dòng gồm hủy, No14 tính 36 đơn |
| three | U5, 4 khách trước kỳ, 10–12/2026, tháng giữa trống | Mới 1/0/1, chuyển 1/0/0, lũy kế 5/5/6, doanh thu 200.000/0/300.000 đ, thu 50.000/0/300.000 đ. [Ảnh](integrated/three.png) |
| debt-only, outside, paid | Chọn riêng tháng giữa, thêm 80.000 ngoài kỳ ở bản khác và thu đủ đơn đầu bằng No13 | Kỳ rỗng giữ 5 khách và 150.000 đ nợ. Nợ ngoài kỳ lên 230.000 đ, dataset giữ nguyên. Sau thu, kỳ vẫn 500.000 đ doanh thu, tổng thu lên 500.000 đ |
| empty, new, cancelled, converted, zero, one-dong, balance | Tách kỳ chỉ hủy, chỉ có lũy kế, khách mới, khách cũ chuyển, đơn 0 đ và đơn 1 đ | Chỉ dựng 4 biểu đồ khi có phát sinh. Đơn 0 vẫn tính. Tooltip 1 đ là 0,000001 triệu |
| pair-a, pair-b, return-a, parallel-b, parallel-b-end | A/B cùng mã, khác ID, đơn đặt 12/2026 nhưng tạo 01/2027. Hai phiên độc lập và đổi A → B → A | Cột A 2 và 0,5 triệu, B 1,25 và 0,1 triệu. A giữ 1 đơn hợp lệ dù có thêm đơn hủy |
| large | U10, tháng 12/2026, 10.001 đơn đủ tiền | 9.990.998.990.009.001 đ giữ nguyên ở SQL, JSON và bảng. Tooltip doanh thu và đã thu đều 9.990.998.990,009001 triệu đồng |

<a id="vong-doi"></a>
## Bộ lọc, vòng đời và lỗi

- Kiểm kỳ mặc định, 1/12/24 tháng, qua năm và năm nhuận. 9 kỳ sai tại Vue phát 0 GET. 14 kỳ sai gửi thẳng PHP trả 422. Hai phản hồi cũ bị giữ trước kỳ thứ ba hợp lệ hoặc sai. Khi lỗi JSON hoặc lệch tháng, báo cáo cũ được gỡ và thử lại thành công.
- Gắn vào instance Chart.js thực tế để đọc màu, điểm, trục, tiêu đề và tooltip. Với mỗi lần đo, không có ID chart của kết quả trước còn sống. Khi rỗng, chuyển No9 hoặc nhận kỳ sai, instance về 0.
- Chặn tải thư viện rồi thử lại, đếm 0 GET báo cáo mới. Giữ tải thư viện khi rời Báo cáo, thả sau khi đã sang No9 và kiểm registries. Mô phỏng canvas thứ ba lỗi, kiểm hai instance đã dựng được hủy, bảng còn hoạt động và nút thử lại dựng đủ bốn.
- Đổi kích thước cửa sổ ở 1440, 768, 390, 320 px cho 1/12/24 tháng. Kiểm tooltip bằng rê chuột và chạm mô phỏng. Chạy trên Chromium của Windows. Các trình duyệt và điện thoại vật lý khác chưa chạy trong lượt #45.

Hưng review bản nháp sau khi có SHA. Bổ sung CI riêng và kết quả hồi quy #49 sau khi ghép, rồi cập nhật #52 và #45.
