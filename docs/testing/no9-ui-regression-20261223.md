# Kiểm thử No9 sau cập nhật giao diện

Ngày 23/12/2026, trên [30b0732](https://github.com/ngynneyu/team_19_no_3/commit/30b07320a6e37427c79f8e55b601a45382ad3ae7) của [PR #56](https://github.com/ngynneyu/team_19_no_3/pull/56). UI từ #60, phần chức năng No9 từ #34. PR vẫn chờ review, chưa merge vào main.

Kết quả cuối cùng **116/116 ca đạt, 0 bỏ qua**. Lượt đầy đủ chạy 11 phút 42,6 giây, đạt 101/116. Có 15 ca dùng bộ chọn của giao diện cũ. Sau khi cập nhật bộ chọn, chạy lại đủ 15 ca trong 1 phút 21,4 giây, tất cả đạt. Không sửa mã ứng dụng trong lần kiểm thử này. Đây là kết quả gộp hai lượt, mỗi ca có kết quả đạt ở lần chạy cuối.

## Môi trường và phạm vi

- Windows, Edge, Playwright 1.62.1, PHP 8.6.0, MySQL 8.4.13, Node 26.14.0. Vue chạy từ đúng checkout 30b0732 qua Vite.
- Chạy lại bộ gốc gồm 11 ca trong `34.spec.js` và 105 ca bổ sung trong `extra.spec.js`. PHP dùng mã của cùng checkout, chỉ cấu hình kết nối DB thử và thêm endpoint nhận diện môi trường. Hai PHP server dùng chung bản sao riêng của DB thử `crm_ci` tại cổng 33394, bật khóa ngoại. Không ghi lên DB đang dùng để xem giao diện.
- Giữ nguyên các kiểm tra HTTP, SQL, quyền sở hữu, CSRF, dữ liệu đầu vào, giao dịch rollback, đồng bộ hẹn, thời gian, phản hồi muộn, mất mạng, Back/F5 và đồng bộ nhiều tab.
- Bộ chọn được đổi cho liên kết thêm có biểu tượng, nút tài khoản `.user-trigger`, Logout có role button, chữ trên trang hồ sơ/trang chủ và màu đỏ `rgb(187, 48, 59)` của CSS mới. Trong ca rollback, bảng và liên kết ghi vẫn phải ẩn. Liên kết quay lại danh sách mới được phép hiện.
- Chưa kiểm thử ghép chung #58. Tình huống 401 cũ về sau thông báo đăng nhập mới đã ghi trong PR vẫn nằm ngoài bộ 116 ca này.

## Đối soát sau chạy

Sau dọn tài khoản và dữ liệu do các lượt thử tạo, DB thử còn 4 User, 48 khách, 96 đơn, 48 lịch sử. Không còn tài khoản thử hay CHECK `t4_reject`, khóa ngoại vẫn bật.

## Kết quả từng ca

| STT | Ca kiểm thử | Kết quả cuối | Chạy lại sau đổi bộ chọn |
|---|---|---|---|
| 1 | #34 activity POST · từ chối khách, sai vai trò, sau logout và phiên bị khóa | Đạt | — |
| 2 | #34 activity POST · thao tác ghi thiếu CSRF bị chặn | Đạt | — |
| 3 | #34 activity GET · từ chối khách, sai vai trò, sau logout và phiên bị khóa | Đạt | — |
| 4 | #34 activity DELETE · từ chối khách, sai vai trò, sau logout và phiên bị khóa | Đạt | — |
| 5 | #34 activity DELETE · thao tác ghi thiếu CSRF bị chặn | Đạt | — |
| 6 | #34 · xóa thất bại khi không cập nhật được hẹn thì khôi phục cả lịch sử | Đạt | — |
| 7 | #34 · đủ 5 loại, thời gian, nội dung và hẹn sau chăm sóc | Đạt | — |
| 8 | #34 · nhập lùi, xóa lần cũ, lần mới không hẹn, khôi phục lần gần nhất | Đạt | — |
| 9 | #34 · trùng thời gian dùng ID giảm, ghi song song và rollback | Đạt | — |
| 10 | #34 · từ chối lịch sử sai khách hoặc sai chủ | Đạt | — |
| 11 | #34 · trang thêm độc lập, báo lỗi tại ô và giữ dữ liệu | Đạt | — |
| 12 | KT06 Vue HTTP SQL | Đạt | — |
| 13 | Vue form, PHP 422, cancel, F5, text | Đạt | — |
| 14 | KT02 same code + forged owner + CSRF | Đạt | — |
| 15 | T2 load, retry, late response, switch account | Đạt | — |
| 16 | POST vs DELETE same customer, malformed fields, SQL | Đạt | — |
| 17 | No9 · giữ cả GET phiên và GET lịch sử cũ khi logout ở tab khác | Đạt | — |
| 18 | No9 · HTML 404 và JSON 422 hỏng không làm mất trang hay bản nháp | Đạt | — |
| 19 | No9 · CSRF sai khi thêm và xóa, lỗi mạng lúc lấy token, không ghi lặp | Đạt | — |
| 20 | No9 · banner lỗi đăng xuất thay thông báo 404 khi đã về No6 | Đạt | — |
| 21 | No9 · GET thiếu server_time, thử lại được ở lịch sử và trang thêm | Đạt | — |
| 22 | No9 · tab khác đăng xuất khi logout ở form đang chờ rồi lỗi mạng | Đạt | — |
| 23 | No9 · tab thứ hai tự đăng xuất do sai vai trò | Đạt | — |
| 24 | No9 · mất phản hồi sau khi logout đã trả 200 | Đạt | — |
| 25 | No9 · tab khác mất phản hồi đăng xuất từ No6 | Đạt | — |
| 26 | No9 · tab khác mất phản hồi đăng xuất từ No11 | Đạt | — |
| 27 | No9 · tab khác mất phản hồi đăng xuất từ wrong-role | Đạt | — |
| 28 | No9 · logout 401 từ No6 | Đạt | — |
| 29 | No9 · logout 401 từ No11 | Đạt | — |
| 30 | No9 · logout 401 từ wrong-role | Đạt | — |
| 31 | No9 · F5 đổi sang Admin tại customer?id= | Đạt | — |
| 32 | No9 · F5 đổi sang Admin tại activity-new?customer_id= | Đạt | — |
| 33 | No9 · mất hai phản hồi, focus lại từ customer?id= | Đạt | — |
| 34 | No9 · mất hai phản hồi, focus lại từ activity-new?customer_id= | Đạt | — |
| 35 | No9 · F5 đổi sang Admin khi chờ lịch sử đầu tiên customer?id= | Đạt | — |
| 36 | No9 · F5 đổi sang Admin khi chờ lịch sử đầu tiên activity-new?customer_id= | Đạt | — |
| 37 | No9 · F5 xác nhận logout từ customer?id= | Đạt | — |
| 38 | No9 · F5 xác nhận logout từ activity-new?customer_id= | Đạt | — |
| 39 | No9 · F5 nhận Admin trước storage customer?id= | Đạt | — |
| 40 | No9 · F5 nhận Admin trước storage activity-new?customer_id= | Đạt | — |
| 41 | No9 · F5 giữa POST logout tại customer?id= | Đạt | — |
| 42 | No9 · F5 giữa POST logout tại activity-new?customer_id= | Đạt | — |
| 43 | No9 · F5 GET đầu tiên trả Admin tại customer?id= | Đạt | — |
| 44 | No9 · F5 GET đầu tiên trả Admin tại activity-new?customer_id= | Đạt | — |
| 45 | No9 thử lại phiên từ No6, trang thêm và sau POST, SQL chỉ một dòng | Đạt | — |
| 46 | No9 giờ PHP sau GET chậm, lệch 20000 | Đạt | — |
| 47 | No9 giờ PHP sau GET chậm, lệch -20000 | Đạt | — |
| 48 | No9 Back sau lỗi phiên về customers | Đạt | — |
| 49 | No9 Back sau lỗi phiên về orders | Đạt | — |
| 50 | No9 Back sau lỗi phiên về home | Đạt | — |
| 51 | No9 DELETE đã ghi, GET mất mạng, chỉ thử lại GET | Đạt | — |
| 52 | No9 stale Back logout home | Đạt | — |
| 53 | No9 stale Back logout customers | Đạt | — |
| 54 | No9 stale Back logout orders | Đạt | — |
| 55 | No9 uncertain DELETE lost | Đạt | — |
| 56 | No9 uncertain DELETE missing | Đạt | — |
| 57 | No9 uncertain DELETE not-sent | Đạt | — |
| 58 | No9 F5 Back Admin customer?id= customers | Đạt | — |
| 59 | No9 F5 Back Admin customer?id= customers/new | Đạt | — |
| 60 | No9 F5 Back Admin customer?id= orders | Đạt | — |
| 61 | No9 F5 Back Admin activity-new?customer_id= customers | Đạt | — |
| 62 | No9 F5 Back Admin activity-new?customer_id= customers/new | Đạt | — |
| 63 | No9 F5 Back Admin activity-new?customer_id= orders | Đạt | — |
| 64 | No9 Unicode whitespace | Đạt | — |
| 65 | No9 double slow GET delivery | Đạt | — |
| 66 | No9 double slow GET processing | Đạt | — |
| 67 | No9 default after two delayed responses and concurrent insert | Đạt | — |
| 68 | No9 DELETE still present after repeated GET retry | Đạt | — |
| 69 | No9 clock rejects missing session, wrong role and missing token | Đạt | — |
| 70 | No9 Hung clock invalid_csrf retries without logout | Đạt | — |
| 71 | No9 Hung DELETE 500 rollback and read-only retry | Đạt | — |
| 72 | No9 Hung PHP test runners return 404 over HTTP | Đạt | — |
| 73 | No9 Hung clock session expiry and role still deny access | Đạt | — |
| 74 | Merge main No7 closes stale draft and retries B session | Đạt | — |
| 75 | Merge main guest register syncs to profile without saving draft | Đạt | — |
| 76 | Postmerge No9 401 then another tab logs in before register | Đạt | Có |
| 77 | Postmerge No7 recheck interrupted by No9 then Back on verified session | Đạt | — |
| 78 | No9 register sync race register first | Đạt | Có |
| 79 | No9 register sync race login first | Đạt | Có |
| 80 | No9 Back during register check and cross-tab login | Đạt | Có |
| 81 | No9 Back during register check and cross-tab logout | Đạt | — |
| 82 | No9 double Back register Admin customer?id= customers | Đạt | — |
| 83 | No9 double Back register Admin customer?id= customers/new | Đạt | — |
| 84 | No9 double Back register Admin customer?id= orders | Đạt | — |
| 85 | No9 double Back register Admin activity-new?customer_id= customers | Đạt | — |
| 86 | No9 double Back register Admin activity-new?customer_id= customers/new | Đạt | — |
| 87 | No9 double Back register Admin activity-new?customer_id= orders | Đạt | — |
| 88 | No9 response order register customer?id= customers | Đạt | — |
| 89 | No9 response order history customer?id= customers | Đạt | — |
| 90 | No9 response order register customer?id= customers/new | Đạt | — |
| 91 | No9 response order history customer?id= customers/new | Đạt | — |
| 92 | No9 response order register customer?id= orders | Đạt | — |
| 93 | No9 response order history customer?id= orders | Đạt | — |
| 94 | No9 response order register activity-new?customer_id= customers | Đạt | — |
| 95 | No9 response order history activity-new?customer_id= customers | Đạt | — |
| 96 | No9 response order register activity-new?customer_id= customers/new | Đạt | — |
| 97 | No9 response order history activity-new?customer_id= customers/new | Đạt | — |
| 98 | No9 response order register activity-new?customer_id= orders | Đạt | — |
| 99 | No9 response order history activity-new?customer_id= orders | Đạt | — |
| 100 | No9 response order rollback retry | Đạt | Có |
| 101 | No9 remount sync history customer?id= customers | Đạt | — |
| 102 | No9 remount sync history customer?id= customers/new | Đạt | — |
| 103 | No9 remount sync history customer?id= orders | Đạt | — |
| 104 | No9 remount sync fresh Admin after logout 200 customer?id= | Đạt | Có |
| 105 | No9 remount sync fresh Admin after logout 401 customer?id= | Đạt | Có |
| 106 | No9 remount sync fresh Admin after logout lost customer?id= | Đạt | Có |
| 107 | No9 remount sync history activity-new?customer_id= customers | Đạt | — |
| 108 | No9 remount sync history activity-new?customer_id= customers/new | Đạt | — |
| 109 | No9 remount sync history activity-new?customer_id= orders | Đạt | — |
| 110 | No9 remount sync fresh Admin after logout 200 activity-new?customer_id= | Đạt | Có |
| 111 | No9 remount sync fresh Admin after logout 401 activity-new?customer_id= | Đạt | Có |
| 112 | No9 remount sync fresh Admin after logout lost activity-new?customer_id= | Đạt | Có |
| 113 | No9 external logout 401 then new Admin customer?id= from User | Đạt | Có |
| 114 | No9 external logout 401 then new Admin customer?id= from Admin | Đạt | Có |
| 115 | No9 external logout 401 then new Admin activity-new?customer_id= from User | Đạt | Có |
| 116 | No9 external logout 401 then new Admin activity-new?customer_id= from Admin | Đạt | Có |
