# Uyên kiểm chéo Vinh trên main tích hợp

**28/12 · `974a72f` + nháp** · [Kiểm lại trong NO40](review-2812.txt) trên máy Uyên. Vinh còn chạy No6–9 và kiểm chéo A trên SHA chốt.

**Codex kiểm local cho Uyên · 27/12/2026 · `6475721`**. Rà thay đổi từ parent thứ nhất của từng merge, đối chiếu [routes](../../../final-frontend/src/services/routes.js), [client](../../../final-frontend/src/services/api.js), [model khách](../../../final-api/app/model/customer.php) và thay đổi No6/8 ở #72. Dưới đây là kết quả trên máy Uyên. Không thay xác nhận của Vinh hay review trên SHA chốt.

| Việc | PR ghép | Review lịch sử của Uyên | Kiểm lần này |
|---|---|---|---|
| CV-T4-05 #32 · No7 | [#59](https://github.com/ngynneyu/team_19_no_3/pull/59) `8da7f84` | [APPROVED](https://github.com/ngynneyu/team_19_no_3/pull/59#pullrequestreview-6457810249) `e85bb72` | B7-contact, B7-parallel, J1 đạt |
| CV-T4-06 #33 · No8 | [#62](https://github.com/ngynneyu/team_19_no_3/pull/62) `67d0039` | [APPROVED](https://github.com/ngynneyu/team_19_no_3/pull/62#pullrequestreview-6489810430) `85332af` | B8-1/2/3, B6-filter, P-1/25, No11 82 đạt |
| CV-T4-07 #36 · No6 | [#67](https://github.com/ngynneyu/team_19_no_3/pull/67) `316caad` | [APPROVED](https://github.com/ngynneyu/team_19_no_3/pull/67#pullrequestreview-6509939423) `9aa8514` | B6-page/filter/delete, J1, J+B, J8a, P-lock, No11 87 đạt |
| CV-T4-08 #38 · No9 | [#69](https://github.com/ngynneyu/team_19_no_3/pull/69) `146e436` | [APPROVED](https://github.com/ngynneyu/team_19_no_3/pull/69#pullrequestreview-6515476322) `cfb482e` | B9-route, MA69/MB69, MAFull/MBFull, J, C-lost và T2 đạt |

## Các ca tái hiện

[Mốc B, P, M, J, C](acceptance.txt) · [T2 và No11](regression.txt) · [Cách chạy](README.md). 9/9 mốc mang tiền tố B. Các mốc giao nhau chỉ tham chiếu, không tính thêm vào [69 mốc sau sửa No13](final-check.txt).

| Ca | Dữ liệu, thao tác và kỳ vọng | Thực đo |
|---|---|---|
| J1, B7-contact | No7 nhập, xác nhận, sửa lại, đăng ký. Bỏ hết liên hệ, đổi hoa/thường email và dùng chấm/gạch ngang hoặc khoảng trắng trong cùng số | Thiếu liên hệ 422. Cùng chủ 422 đúng cả email và phone ở validate/create. Khác chủ 201 cùng KH00001. DB chữ thường, 10 chữ số giữ 0. [Lead mới](lead.png) |
| B7-parallel | Hai form Facebook riêng, hai phiên cùng U7, hai PHP, cùng đăng ký | PROCESSLIST có SLEEP và FOR UPDATE cùng lúc, hai HTTP 201, KH00002 và KH00003 |
| B8-1/2/3 | Sau KT-07, mở U6 khách 50 từ No9, sửa tên, giữ mã và email của chính khách. Chọn Lead → Khách → giữ Khách | Mỗi lượt POST 200 không đổi loại trước khi lưu, PUT 200. Mốc NULL → 21:22:20 → giữ nguyên. So trước/sau giữ chủ, ngày tạo, hẹn, lịch sử và 23 đơn |
| B6-filter, P-1/25 | Chọn loại 1 hoặc 2, `q` và hai đầu ngày tạo 27/12. No8 thử mã của khách khác cùng chủ và ID ngoài chủ | 3 Lead, 0 Khách. Trùng mã 422. Đổi ID hai chiều GET/POST/PUT và xóa khách ngoài chủ 404. Chụp dữ liệu ba bảng trước/sau giống nhau |
| B6-page, T2 2–4, J1 | No6 ID giảm dần. Tìm mã, tên, một phần email và điện thoại như [#27](https://github.com/ngynneyu/team_19_no_3/pull/27) | 24→1 đủ 10+10+4 và 20+4. Hai User T2 và Lead x=55 đúng ID. Tìm `ead@exam`, `045612` trả đúng x. Lọc Lead giữ khi chuyển trang |
| J+B, J+C | Hẹn B 23:59:59 hôm nay. `needs_care=1`, nhập C trước A | Đúng khách, ngày đỏ No6/9. [Ba lịch sử](care-addC.png) vẫn có một đơn hợp lệ, 200.000 / 75.000 / 125.000 |
| P-lock, B6-delete, J8a | No2 xóa User có khách, No6 xóa khách chỉ có lịch sử hoặc chỉ còn đơn hủy | 409, 200 xóa cả khách và lịch sử, 409. Model khóa và xóa trong transaction. FK bật |
| B9-route, MA69/MB69 | No6/11 → No9. Thiếu ID, sai định dạng, ID 25 của U2 dưới U1. No8 và trang BB ngoài chủ | Các route sai về No6, không lộ tên U2. Logout, F5 và Back về đăng nhập. No9 đúng chủ có đủ 6 thẻ, bảng DH000002 hủy trước DH000001 cùng ngày |
| J, C-lost | F5 mỗi bước, thông tin liên hệ, ghi chú dạng thẻ HTML, No8/12/13, thêm và xóa | Chữ hiển thị nguyên văn, đúng route. Lỗi đọc sau DELETE làm hai thẻ “Chưa cập nhật”. Thử lại chỉ GET, không lặp thao tác ghi |
| No11 82–87 | Kiểm sau #72, tên chỉ BOM và ID xóa sai kiểu cho cả No6/11 | No8 422 theo name. Tên cũ dùng mã khách, chuyển trang được. Sáu lỗi 422 dùng chung [delete-input.php](../../../final-api/app/controller/delete-input.php), DB không đổi |

**Phát hiện.** Không tái hiện lỗi chặn nghiệm thu B trong các ca trên. Hai góp ý P2/P3 của #69 về đổi ngày và thiếu tổng đã có sửa trên `cfb482e`, các kiểm thử Node cho đổi màu qua nửa đêm và thử lại khi thiếu giá trị đều đạt. Việc No8 chủ động trả khách có đơn về Lead đưa `converted_at` về NULL là hành vi đo được, cần Vinh cùng Hưng chốt theo [điểm mở trong thiết kế](../../design/analysis.md). Hủy/xóa đơn không tự đổi loại. Chờ Vinh ghi lượt máy mình, kiểm Hưng và cùng Uyên demo trên SHA cuối.
