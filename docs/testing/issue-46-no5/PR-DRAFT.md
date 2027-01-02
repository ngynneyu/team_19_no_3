# PR #81 · No5 Hồ sơ cá nhân · Bản nháp xin review

[Issue #46](https://github.com/ngynneyu/team_19_no_3/issues/46) · [PR #81](https://github.com/ngynneyu/team_19_no_3/pull/81) · A-BB-06 · KT-01 đến KT-03 · Hưng phụ trách, Vinh review.

**Phiên bản nghiệm thu ngày 02/01/2027** áp dụng cho mã nguồn và runner tại commit `e646975349e97a51cc1362b5dbaeb0222b02dfc2` trên `feature/46-profile`, base `4554989c9fa313b8d3f5cc552c7a61e6e7bee166`. [CI đúng SHA](https://github.com/ngynneyu/team_19_no_3/actions/runs/53286201427) đạt 5/5. Commit cập nhật tài liệu sau SHA này chỉ thay đổi minh chứng.

**Kết quả kiểm thử tại e646975** gồm 8/8 file PHP hợp lệ, 116/116 kiểm tra helpers, 7/7 nhóm PHP No5, 1/1 kiểm tra cách ly thư mục CLI, 412/412 test frontend, build thành công, 3/3 test runner F09, 81/81 nhóm kiểm tra HTTP, SQL, tệp và trình duyệt cùng 62/62 tổ hợp F24–F26. Runner thoát 0 và dọn DB, API/build và phiên thử. Một nhóm có thể chứa nhiều assertion. Các số này thuộc các bộ riêng.

Căn cứ [No5](../../requirements/No3_quan_ly_khach_hang_crm.md#L526-L580), [quy định phiên](../../design/api-t2.md#L173-L176) và [mẫu #40](https://github.com/ngynneyu/team_19_no_3/issues/40). Trên GitHub, #28, #29, #31 và #40 đã đóng. Bản đầu có chức năng xóa avatar riêng và nhánh trả 401 khi kiểm tra lại User. #46 yêu cầu giữ ảnh khi không chọn tệp và 403 cho API User. Không thấy quyết định bổ sung xóa ảnh riêng trong issue hoặc thảo luận PR. Bản này bỏ thao tác đó riêng ở No5 và giữ mã 401 của `session.php`.

## Bổ sung nghiệm thu đổi mật khẩu và hai PHP worker

Runner dùng context riêng cho mỗi ca COMMIT. Sau ca đồng thời, mật khẩu hiện tại được chuẩn hóa về `passA`. Ca tiếp theo dùng đúng `passA` và xác nhận mật khẩu này hết hiệu lực sau khi đổi.

CLI và cả hai PHP worker tại cổng 8000, 8001 được đối chiếu datadir, schema, FK, múi giờ và marker. Phép kiểm chạy khi khởi tạo, sau khi chọn DB thử và ngay trước ca đồng thời.

[Kết quả độc lập của Vinh tại e646975](https://github.com/ngynneyu/team_19_no_3/pull/81#issuecomment-8306798710) xác nhận 81/81 nhóm và 62/62 tổ hợp, thoát 0. Log ba ca mới

```text
PASS 31 Password unknown COMMIT after commit: one POST, safe UI, SQL and login agree
PASS 32 Password unknown COMMIT rollback: one POST, safe UI, SQL and login agree
PASS 33 Two PHP servers overlap on shared row lock: one success, one stale session, version +1
```

Ca 34 trở đi tiếp tục xác minh chuỗi mật khẩu và toàn bộ hồi quy hồ sơ. Tổng kỳ vọng của runner là 81 nhóm và 62 tổ hợp riêng. Chỉ ghi nhận đạt khi tiến trình thoát 0 và đã dọn môi trường.

## F30 · Xác minh trên giao diện khi PHP mất xác nhận COMMIT

Trước khi sửa, sau HTTP 500, nút lưu vẫn bật và không có nút tải lại. Nếu ảnh đã được ghi, gửi lại có thể gặp 409. [Controller](../../../final-api/app/controller/profile.php#L240-L251) ghi lỗi gốc vào log máy chủ và chỉ đánh dấu kết quả chưa xác định khi lỗi xảy ra ở bước COMMIT. Lỗi UPDATE trước đó ở ca 16 giữ cách xử lý cũ.

Ví dụ phản hồi HTTP 500 của POST `profile.php` khi mất xác nhận COMMIT

```json
{"success":false,"code":500,"message":"Chưa xác nhận được kết quả lưu. Vui lòng tải lại hồ sơ để kiểm tra.","data":null,"errors":{"reason":"profile_commit_unknown"}}
```

[API client](../../../final-frontend/src/services/api.js#L103-L106) chuyển tiếp trường `errors.reason`. [Vue](../../../final-frontend/src/components/Profile.vue#L241-L258) giữ nháp, khóa lưu và hiện **Tải lại hồ sơ**. Bấm nút này gửi GET kèm `save_id`, cập nhật header theo DB. Không có biên nhận thì không báo thành công. Nếu ảnh đã đổi, người dùng chủ động tải lại lần nữa để bỏ nháp và nhận ảnh server. Nếu DB đã rollback, người dùng có thể tự gửi lại bản nháp.

[Sáu ca 76–81](../../../tests/no46.cjs#L1498-L1561) chạy ngay sau nhóm 75 trên Chromium, dùng cùng cơ chế giả lập lỗi ở bản sao API. Test thao tác qua form, đối chiếu SQL, header, tệp, preview, trạng thái nút và đếm POST để phát hiện tự gửi lại. Sáu ca nằm trong 81 nhóm tích hợp, tách biệt với 62 tổ hợp M01–M62.

## F29 · Mất xác nhận COMMIT

Sau khi UPDATE thành công, [controller](../../../final-api/app/controller/profile.php#L227-L251) ghi nhớ tên ảnh cũ ngay trước khi gọi [commit](../../../final-api/app/model/profile.php#L55-L60). Nếu PHP nhận lỗi tại bước này, rollback có thể không còn tác dụng vì DB đã ghi xong. [Hàm xử lý lỗi](../../../final-api/app/controller/profile.php#L157-L182) giữ ngoại lệ gốc và đưa cả hai tên ảnh hợp lệ vào hàng chờ. Nếu chỉ đổi tên thì không tạo dấu. Nếu trước đó dùng ảnh mặc định thì chỉ tạo dấu cho tệp mới.

Khi mở hoặc lưu hồ sơ lần sau, máy chủ [đối chiếu tham chiếu của tất cả User](../../../final-api/app/common/profile-avatar.php#L27-L72) và chỉ xóa tệp không còn được dùng. Nếu không ghi được dấu, máy chủ giữ tệp và ghi log để quản trị viên kiểm tra như F27.

### Bằng chứng hồi quy

Trước khi sửa, test gặp lỗi ở bước kiểm tra hai dấu sau khi DB đã commit. [Nhóm 72](../../../tests/no46.cjs#L1460-L1497) dùng MariaDB và tệp thật. [Runner](../../../tests/no46-env.cjs#L231-L240) chỉ thay model ở bản sao API trong thư mục thử và khôi phục trong `finally`. Runner giả lập ngoại lệ ngay trước hoặc sau COMMIT, không ngắt kết nối vật lý. POST trả 500 không lộ chi tiết nội bộ. Trước GET, cả hai tệp và hai dấu còn nguyên. GET đọc đúng tên, ảnh theo SQL và không xác nhận nhầm lần lưu.

| Kết quả giao dịch | Sau GET kiểm tra lại |
|---|---|
| COMMIT thành công, ảnh cũ không còn người dùng | Giữ ảnh mới, dọn ảnh cũ, gỡ cả hai dấu |
| Chưa COMMIT, rollback thành công | Giữ nguyên dòng SQL và ảnh cũ, dọn ảnh mới, gỡ cả hai dấu |
| COMMIT thành công, User khác vẫn dùng ảnh cũ | Giữ cả hai ảnh, đối chiếu cả hai User, gỡ cả hai dấu |

[Test PHP](../../../final-api/tests/profile_test.php#L275-L296) giả lập thêm lỗi rollback sau lỗi COMMIT, kiểm tra đúng ngoại lệ gốc, không đọc lại qua kết nối lỗi và số dấu tương ứng khi chỉ đổi tên, thêm ảnh đầu tiên hoặc thay ảnh.

## F27–F28 · Sau review lần 10

### F27 · Ghi hồ sơ và rollback cùng lỗi

Khi ảnh đã được chuyển vào kho và UPDATE lỗi trước COMMIT, [controller](../../../final-api/app/controller/profile.php#L227-L251) gọi [hàm xử lý lỗi](../../../final-api/app/controller/profile.php#L157-L182). Nếu rollback thành công, hệ thống kiểm tra tham chiếu và dọn ngay như ca 16. Nếu rollback ném ngoại lệ, hệ thống ghi riêng loại lỗi rollback, giữ lỗi ghi ban đầu và [tạo dấu chờ dọn](../../../final-api/app/common/profile-avatar.php#L46-L72) cho ảnh mới. Yêu cầu hồ sơ sau kiểm tra lại DB trước khi xóa. Nếu cũng không tạo được dấu, tệp còn trên đĩa và quản trị viên cần đối chiếu DB trước khi dọn theo log.

[Test PHP](../../../final-api/tests/profile_test.php#L220-L273) dùng tệp thật trong kho thử và giả lập ngoại lệ ghi cùng ngoại lệ rollback. Trước khi sửa, lỗi rollback che mất lỗi ghi. Sau khi sửa, test xác nhận không đọc lại qua kết nối lỗi, giữ đúng ngoại lệ gốc và kiểm tra ba tình huống sau.

| Tình huống | Kết quả |
|---|---|
| MariaDB không có người dùng tham chiếu ảnh | Xóa tệp mới và dấu khi thử lại |
| MariaDB có người dùng tham chiếu ảnh | Giữ tệp và gỡ dấu khi thử lại |
| Không thể tạo dấu sau lỗi kép | Giữ tệp, không báo đã lên lịch và giữ lỗi ghi ban đầu |

Ca 16 dùng trigger gây lỗi UPDATE thật. Test lỗi kép mô phỏng ngoại lệ tại bước xử lý giao dịch, chưa thử ngắt kết nối MariaDB vật lý.

### F28 · Kiểm tra ảnh trung gian trong 8 tổ hợp

Trong M32, M33, M35, M36, M58, M59, M61 và M62, [runner](../../../tests/no46-matrix.cjs#L71-L108) theo dõi ba ảnh liên tiếp A → B → C. Sau lần ghi mất phản hồi, B phải khác A, khớp SQL và tồn tại trên đĩa, còn A đã bị xóa. Sau khi phiên thứ hai thay ảnh, C phải khác B, tồn tại và khớp SQL, còn B đã bị xóa. [Kiểm tra cuối](../../../tests/no46-matrix.cjs#L166-L171) đối chiếu đúng tám mã trong 62 tổ hợp, không cộng thêm vào tổng.

Kết quả đạt 8/8 trong lượt chạy 62/62. Để kiểm tra khả năng phát hiện lỗi, ở một lượt riêng trên bản sao tạm, tạo lại tệp mang tên B ngay sau khi ảnh C được lưu trong M32. Assertion kiểm tra B đã biến mất thất bại đúng tại M32. Lượt cố ý gây lỗi này không tính vào tổng và không thay đổi mã chạy chính.

## F24–F26 · Sửa sau review lần chín và rà soát tổng thể

[Profile.vue](../../../final-frontend/src/components/Profile.vue#L11-L29) tách ba phần. `serverProfile` giữ dữ liệu hiện hành đã xác minh cho cùng phiên. `originalProfile` giữ mốc so sánh khi ghi. `draftProfile` giữ tên người dùng đang sửa, tệp và URL xem trước. Tên nháp rỗng vẫn là một lần sửa và phải được PHP kiểm tra. Khi bấm lưu, [form giữ nguyên dữ liệu gửi](../../../final-frontend/src/components/Profile.vue#L155-L166) trong lúc chờ CSRF. API và schema không đổi trong vòng này.

| Lỗi | Thay đổi | Minh chứng |
|---|---|---|
| F24 · Mất phản hồi sau khi ghi | [Cập nhật trường chưa sửa](../../../final-frontend/src/components/Profile.vue#L292-L321) ngay khi xác minh được phiên. Giữ nháp, mã lần lưu và mốc so sánh trong khi chờ xác nhận. | [Test Vue](../../../final-frontend/tests/session-avatar.test.js#L5260) và M25–M36, M51–M62 |
| F25 · Bỏ chọn tệp làm hiện ảnh đã xóa | [Bỏ URL xem trước](../../../final-frontend/src/components/Profile.vue#L41-L51) và hiển thị ảnh server hiện hành. Vẫn khóa lưu nếu còn xung đột. | [Test Vue](../../../final-frontend/tests/session-avatar.test.js#L5222) và 22 lượt bỏ chọn trong M01–M24, M37–M50 |
| F26 · GET tải lại gặp lỗi sau khi phiên đã cập nhật | [Theo dõi phiên khi đang đọc](../../../final-frontend/src/components/Profile.vue#L292-L307) và [đối chiếu khi yêu cầu lỗi](../../../final-frontend/src/components/Profile.vue#L240-L262). Giữ nháp và cho phép thử lại bằng GET. | [Test lúc GET đang chờ và sau khi lỗi](../../../final-frontend/tests/session-avatar.test.js#L5260), M44–M62 |

### 62 tổ hợp hồi quy trên Chromium và MariaDB

[Runner No5](../../../tests/no46.cjs#L1455-L1459) chạy [bộ tổ hợp](../../../tests/no46-matrix.cjs#L10-L172) giữa nhóm 74 và 75 trong cùng môi trường cô lập. Mỗi luồng lần lượt thử bản nháp chưa sửa, chỉ tên, chỉ ảnh, cả hai. Với mỗi bản nháp, phiên thứ hai sửa tên, ảnh hoặc cả hai. Hai luồng cần HTTP 409 chỉ lấy bảy cặp có trường sửa trùng nhau. Mã M01–M62 giữ thứ tự trong bảng rà soát. Mỗi tổ hợp chỉ tính một lần dù có nhiều trường sai.

| Mã | Tình huống | Trước khi sửa | Sau khi sửa |
|---|---|---:|---:|
| M01–M12 | Quay lại tab bằng sự kiện focus | 8/12 | 12/12 |
| M13–M24 | Thay tham số trên cùng trang | 8/12 | 12/12 |
| M25–M36 | Mất phản hồi sau commit rồi focus | 5/12 | 12/12 |
| M37–M43 | Xung đột 409 rồi focus | 3/7 | 7/7 |
| M44–M50 | Xung đột 409, cập nhật dữ liệu từ phiên khác khi GET chờ rồi làm GET thất bại | 2/7 | 7/7 |
| M51–M62 | Mất phản hồi sau commit, kiểm tra phiên trong khi GET chờ rồi làm GET thất bại | 5/12 | 12/12 |
| **Tổng** | | **31/62** | **62/62** |

[Kiểm tra từng tổ hợp](../../../tests/no46-matrix.cjs#L71-L149) đối chiếu tên, đường dẫn ảnh trên header và trong SQL, sự tồn tại của tệp cũ khi ảnh thay đổi, trường đang sửa, tệp được chọn, preview, thông báo và trạng thái nút lưu. Khi cần xác nhận hoặc giải quyết xung đột, runner tải lại đến khi form khớp dữ liệu server và kiểm tra số POST từ tab chính. Phiên thứ hai dùng API thật. Playwright điều khiển thời điểm focus, hủy phản hồi sau commit hoặc ngắt GET để tái hiện lỗi mạng.

## Bản sửa sau review lần tám

| Lỗi | Cách xử lý | Minh chứng |
|---|---|---|
| F22 · Yêu cầu phiên tới PHP sau GET đối chiếu | [App.vue](../../../final-frontend/src/App.vue#L195-L204) tạo mã kiểm tra. [session.php](../../../final-api/app/controller/session.php#L10-L18) ghi nhận mã sau khi đọc User. [profile.php](../../../final-api/app/controller/profile.php#L194-L212) đối chiếu trong cùng phiên PHP. Khi chưa biết kết quả nào mới hơn, [form](../../../final-frontend/src/components/Profile.vue#L205-L230) giữ nháp và cho phép kiểm tra lại, không báo thành công hoặc tự ghi tiếp. | [Test Vue](../../../final-frontend/tests/session-avatar.test.js#L5176) và [ca 73](../../../tests/no46.cjs#L1372) tách thời điểm gửi request tới PHP và thời điểm nhận phản hồi. Ca 61 và 68 kiểm chiều ngược lại. |
| F23 · Avatar chưa sửa vẫn trỏ đến tệp đã xóa sau 409 | [Profile.vue](../../../final-frontend/src/components/Profile.vue#L291-L317) đồng bộ từng trường sau khi kiểm tra lại phiên. Khi có xung đột, giữ tên nháp, ảnh do người dùng chọn và nút lưu bị khóa. Nếu chưa chọn tệp, ảnh trong form theo header mới. | [Hai test Vue](../../../final-frontend/tests/session-avatar.test.js#L5222) và [ca 74](../../../tests/no46.cjs#L1430) kiểm cả hai trạng thái của ô chọn ảnh. |

## Bản sửa sau review lần bảy

| Lỗi | Cách xử lý | Minh chứng |
|---|---|---|
| F20 · Kiểm tra phiên lần hai trong lúc đọc lại hồ sơ | [App.vue](../../../final-frontend/src/App.vue#L1073) chuyển cho form yêu cầu kiểm tra phiên đang chạy. [Profile.vue](../../../final-frontend/src/components/Profile.vue#L206-L232) nhận biết khi yêu cầu mới bắt đầu trong lúc chờ GET đối chiếu. Nếu chưa xác định được kết quả, Vue giữ nháp và ảnh xem trước, cho phép tải lại và không báo thành công. Header nhận dữ liệu của lần kiểm tra mới. | [Test Vue](../../../final-frontend/tests/session-avatar.test.js#L5120) đếm số lần đọc và xác nhận chỉ có một POST. [Ca 70](../../../tests/no46.cjs#L1284) dùng hai phiên và giữ các phản hồi HTTP thật. |
| F21 · Tên gốc chứa LF, CRLF hoặc CR | [API client](../../../final-frontend/src/services/api.js#L129-L142) gửi thêm tên gốc dưới dạng chuỗi JSON khi tên chứa ký tự xuống dòng. [PHP](../../../final-api/app/controller/profile.php#L60-L100) kiểm tra hai dạng khớp nhau rồi khôi phục tên trước khi đếm ký tự và so với dòng đã khóa. | [Test multipart](../../../final-frontend/tests/profile.test.js#L54), [test PHP](../../../final-api/tests/profile_test.php#L77-L89) và [ca 71–72](../../../tests/no46.cjs#L1338-L1370) kiểm biên 50 ký tự, thay ảnh, đổi tên và xung đột thật. |

## Bản sửa sau review lần sáu

| Lỗi | Cách xử lý | Minh chứng |
|---|---|---|
| F18 · POST cũ về trước phản hồi phiên chứa dữ liệu mới | [App.vue](../../../final-frontend/src/App.vue#L1073) báo cho [Profile.vue](../../../final-frontend/src/components/Profile.vue#L202-L233) khi đang kiểm tra phiên. Vue đọc lại tối đa một lần trong cùng hạn 15 giây, đối chiếu mã lưu trước khi báo thành công hoặc bỏ bản nháp. Nếu đọc lỗi, người dùng có thể kiểm tra lại mà không gửi thêm POST. | [Hai test Vue](../../../final-frontend/tests/session-avatar.test.js#L5062) và [ca 68](../../../tests/no46.cjs#L1195). Ca 61 và 65 kiểm các thứ tự phản hồi khác. |
| F19 · Tab thứ hai làm mất cảnh báo dọn ảnh của tab đầu | [PHP](../../../final-api/app/controller/profile.php#L102-L155) giữ riêng kết quả từng lần lưu trong phiên. GET đúng mã vẫn báo cần quản trị viên xử lý khi tên hoặc ảnh đã bị thay đổi sau đó. | [Test PHP](../../../final-api/tests/profile_test.php#L102-L120) kiểm mã cũ, mã lạ, hết hạn và giới hạn số lần lưu. [Ca 69](../../../tests/no46.cjs#L1236) dùng hai tab thật cùng phiên. |

## Bản sửa sau review lần năm

| Mục | Thay đổi | Bằng chứng |
|---|---|---|
| F14 · GET hoặc POST hồ sơ về muộn | [Profile.vue](../../../final-frontend/src/components/Profile.vue#L155-L231) đối chiếu với thông tin phiên nhận trong lúc chờ. Khi hai kết quả khác nhau, Vue đọc lại bằng GET một lần trong thời hạn chung 15 giây. Nếu dữ liệu lại thay đổi trong lúc đọc, người dùng có thể thử lại. | [Bốn test Vue](../../../final-frontend/tests/session-avatar.test.js#L4967) kiểm cả hai thứ tự cập nhật và giới hạn đọc lại. [Ca 63](../../../tests/no46.cjs#L1079) và [62](../../../tests/no46.cjs#L1102) giữ phản hồi thật. |
| F15 · Lần lưu bị phiên khác thay đổi | [PHP](../../../final-api/app/controller/profile.php#L135-L155) so tên và URL ảnh hiện tại với [dữ liệu đã ghi](../../../final-api/app/controller/profile.php#L269-L279). [Vue](../../../final-frontend/src/components/Profile.vue#L116-L137) giữ nháp và cảnh báo dọn ảnh khi có xung đột. | [Ca 62](../../../tests/no46.cjs#L1039) thử riêng từng trường. [Ca 66](../../../tests/no46.cjs#L1127) kết hợp mất phản hồi và lỗi dọn ảnh. [Test Vue](../../../final-frontend/tests/profile.test.js#L495) xác nhận chỉ gửi một POST. |
| F16 · Header đổi khi form vẫn đang mở | [Theo dõi tên và avatar](../../../final-frontend/src/components/Profile.vue#L285-L317) cả khi chỉ đổi tham số trên cùng trang. Đồng bộ từng trường chưa sửa, giữ nội dung người dùng đang nhập nếu xung đột. | [Hai test Vue](../../../final-frontend/tests/session-avatar.test.js#L4943) với tên đã sửa và chưa sửa. [Ca 64](../../../tests/no46.cjs#L1095) mở lại My Profile từ menu. |
| F17 · Chỉ thay ảnh làm đổi tên cũ | [Controller](../../../final-api/app/controller/profile.php#L80-L100) giữ nguyên tên hợp lệ từ dòng đã khóa nếu không sửa tên. Nếu sửa tên, áp dụng quy tắc chuẩn hóa của No5. | [PHP](../../../final-api/tests/profile_test.php#L66-L77) kiểm cả tên đổi đồng thời và tên vô hình. [Ca 67](../../../tests/no46.cjs#L1171) đi từ No3 qua No4 đến No5 và so từng byte trước, sau khi thay ảnh. |

## Bản sửa sau review lần bốn

| Mục | Thay đổi | Bằng chứng |
|---|---|---|
| F08 · Header nhận phản hồi cũ | [App.vue](../../../final-frontend/src/App.vue#L184-L234) giữ tên và ảnh đã lưu nếu lần đọc cùng phiên bắt đầu trước khi cập nhật. Các trường phiên khác vẫn được đồng bộ. | [Test Vue](../../../final-frontend/tests/session-avatar.test.js#L4839) và [ca 61](../../../tests/no46.cjs#L1014) |
| F09 · Runner treo khi thiếu request | [Hàm giữ phản hồi](../../../tests/no46-hold.cjs) giải phóng các request đang chờ và gỡ trình xử lý kể cả khi chưa nhận request. Lỗi đọc phản hồi được chuyển tới test. | [Ba test độc lập](../../../tests/no46-hold.test.cjs) kiểm quá hạn, lỗi đọc và thứ tự trả phản hồi trước khi gỡ. Kiểm thêm ca 52–53 trên trình duyệt |
| F10 · Avatar sai kiểu | [Controller No5](../../../final-api/app/controller/profile.php#L216-L226) từ chối giá trị có dữ liệu gửi qua JSON hoặc phần văn bản thay cho tệp trước khi ghi. | [Ca 56](../../../tests/no46.cjs#L900) đối chiếu HTTP, cả dòng SQL và thư mục ảnh |
| F11 · Mất cảnh báo dọn ảnh | [PHP](../../../final-api/app/controller/profile.php#L135-L155) lưu kết quả dọn ảnh theo từng mã lần lưu. [Vue](../../../final-frontend/src/components/Profile.vue#L227-L231) báo thành công khi GET xác nhận đúng lần ghi, kèm cảnh báo nếu cần. | [Ca 57–58](../../../tests/no46.cjs#L917) kết hợp mất phản hồi, khóa ảnh và lỗi tạo dấu |
| F12 · Tên cũ vô hình | [Profile.vue](../../../final-frontend/src/components/Profile.vue#L77-L104) so bản nháp với tên ban đầu trên ô nhập, giữ nguyên tên gốc khi gửi sang PHP. | [Hai test Vue](../../../final-frontend/tests/session-avatar.test.js#L4882) với ô chưa sửa và bản nháp thật, [ca 59](../../../tests/no46.cjs#L974) |
| F13 · Gián đoạn GET đối chiếu | [Profile.vue](../../../final-frontend/src/components/Profile.vue#L273-L283) khôi phục hướng dẫn tải lại khi kiểm tra phiên làm gián đoạn GET. Không gửi lại POST tự động. | [Test Vue](../../../final-frontend/tests/session-avatar.test.js#L4906) và [ca 60](../../../tests/no46.cjs#L987) |

## Bản sửa sau review lần ba

| Mục | Sửa ở đâu | Minh chứng hồi quy | Kết quả |
|---|---|---|---|
| F01 · Mật khẩu Unicode 32 ký tự | [Đổi mật khẩu](../../../final-api/app/controller/profile-password.php#L61-L67) dùng `password_hash` với Argon2id. Giữ `password_verify` và cột VARCHAR(255) | [Ca 50](../../../tests/no46.cjs#L773-L789), ca 30 kiểm mật khẩu cũ do No2 cấp | Đạt |
| F02 · Mất nháp khi lỗi mạng | [Vue](../../../final-frontend/src/components/Profile.vue#L116-L241) giữ nguyên form khi đọc lại. [PHP](../../../final-api/app/controller/profile.php#L135-L155) xác nhận lần ghi theo phiên | [Ca 49 và 51](../../../tests/no46.cjs#L748-L821) kiểm cả trước và sau commit, [test giữ input](../../../final-frontend/tests/profile.test.js#L404) | Đạt |
| F03 · Back khi Home đang tải | [App.vue](../../../final-frontend/src/App.vue#L520-L523) hủy kiểm tra cũ rồi kiểm lại cho Profile | Ca 52 và [test phản hồi muộn](../../../final-frontend/tests/session-avatar.test.js#L4760) | Đạt |
| F04 · Hủy khi đang lấy CSRF | [Profile.vue](../../../final-frontend/src/components/Profile.vue#L273-L283) chỉ rõ thao tác chưa gửi, cho bấm lại sau khi xác minh đúng phiên | Ca 53 và [test hai form](../../../final-frontend/tests/session-avatar.test.js#L4789) | Đạt |
| F05 · Lỗi tên cũ còn hiện | [Đồng bộ trường tên](../../../final-frontend/src/components/Profile.vue#L304-L317) bỏ lỗi của trường vừa thay, giữ lỗi độc lập | Ca 54 và [test trạng thái ô nhập](../../../final-frontend/tests/session-avatar.test.js#L4814) | Đạt |
| F06 · Dọn nhầm khi chạy CLI | [PHP](../../../final-api/tests/profile_test.php#L183-L309) tự tạo kho và hàng chờ trong thư mục riêng từng lần chạy | [Runner](../../../tests/no46-env.cjs#L180-L202) đặt tệp và dấu có sẵn trong đường dẫn truyền vào. Cả hai còn nguyên và thư mục riêng đã dọn hết | Đạt |
| F07 · Báo nhầm đã lên lịch | [Ba kết quả dọn ảnh](../../../final-api/app/common/profile-avatar.php#L18-L58), [phản hồi API](../../../final-api/app/controller/profile.php#L261-L279), [thông báo](../../../final-frontend/src/components/Profile.vue#L356-L357) | Ca 17, 45, 55 và [test lỗi thư mục](../../../final-api/tests/profile_test.php#L261-L273) | Đạt |

## Bản sửa sau review lần đầu

| Nhận xét | Vị trí trong bản sửa | Bằng chứng | Kết quả |
|---|---|---|---|
| Mật khẩu mới trùng hiện tại | [profile-password.php L9–43](../../../final-api/app/controller/profile-password.php#L9-L43) | Trước sửa validator nhận ba ô giống nhau. Nay ca 28 kiểm 422 và không đổi DB/phiên | Đạt |
| Thiếu email | [profile.php L190–213](../../../final-api/app/controller/profile.php#L190-L213), [Profile.vue L343–366](../../../final-frontend/src/components/Profile.vue#L353-L376) | Ca 5–6 và [ảnh hồ sơ](profile.png) | Đạt |
| Lỗi từng ô và câu báo thành công | [profile.php L9–20](../../../final-api/app/controller/profile.php#L9-L20), [profile-password.php L9–79](../../../final-api/app/controller/profile-password.php#L9-L91), [hai form](../../../final-frontend/src/components/Profile.vue#L353-L396) | Ca 7–15, 19–31 và [ảnh lỗi](validation.png) | Đạt |
| Dữ liệu thay đổi trong lúc gửi | [Profile.vue L151–256](../../../final-frontend/src/components/Profile.vue#L155-L265), [App.vue L123–130](../../../final-frontend/src/App.vue#L123-L130) | Ca 36, 38 và [test gửi chồng](../../../final-frontend/tests/profile.test.js#L306) | Đạt |
| Tải lỗi vẫn hiện form trống | [Profile.vue L333–341](../../../final-frontend/src/components/Profile.vue#L343-L351) | Ca 35 và [ảnh Thử lại](retry.png) | Đạt |
| Xóa ảnh ngoài phạm vi | [api.js L124–151](../../../final-frontend/src/services/api.js#L124-L151), [profile.php L216–279](../../../final-api/app/controller/profile.php#L216-L279) | Ca 12 và 36 | Đã bỏ |
| Mã 403, khóa dòng, phiên | [profile.php L31–39](../../../final-api/app/controller/profile.php#L31-L39), [profile-password.php L51–79](../../../final-api/app/controller/profile-password.php#L51-L91) | Ca 1, 3, 6, 30, 31, 34 và kiểm tra khóa dòng PHP | Đạt |
| Test tự dọn ảnh | [no46.cjs L238–280](../../../tests/no46.cjs#L241-L283) | Ca 16–17 gọi HTTP thật, quan sát thư mục trước teardown | Đạt |
| Lặp SELECT | [model/profile.php L10–38](../../../final-api/app/model/profile.php#L10-L38) | GET dùng User vừa đọc bởi helper. Hai thao tác ghi cùng kiểm trạng thái và phiên bản bằng `FOR UPDATE` | Đã gộp |
| Lặp kiểm tra marker | [Profile.vue L151–256](../../../final-frontend/src/components/Profile.vue#L155-L265), [App.vue L862–876](../../../final-frontend/src/App.vue#L862-L876) | [Test đổi tab](../../../final-frontend/tests/session-avatar.test.js#L4688) và ca 38 | Đã gộp |

## Bản sửa sau review lần hai

| Nhận xét | Vị trí sửa | Kiểm chứng | Kết quả |
|---|---|---|---|
| Phản hồi cũ có thể hủy kiểm tra phiên mới | [App.vue](../../../final-frontend/src/App.vue#L769-L798), [Profile.vue](../../../final-frontend/src/components/Profile.vue#L266-L323) | Ca 38, 47 và [thử lại sau khi kiểm tra phiên quá hạn](../../../final-frontend/tests/session-avatar.test.js#L4725) | Đạt |
| Hai tab có thể ghi đè tên hoặc ảnh | [Đối chiếu dưới khóa dòng](../../../final-api/app/controller/profile.php#L80-L100), [dữ liệu gửi từ Vue](../../../final-frontend/src/services/api.js#L129-L142) | Ca 43, 44, 48 kiểm cả SQL và thư mục tệp | Đạt |
| Tên vô hình làm kẹt form, mật khẩu chữ Việt bị từ chối | [Kiểm tên](../../../final-api/app/controller/profile.php#L9-L20), [đọc dữ liệu cũ](../../../final-frontend/src/components/Profile.vue#L70-L104), [kiểm chữ và số](../../../final-api/app/controller/profile-password.php#L21-L31) | Ca 42, 46 và biên Unicode trong [test PHP](../../../final-api/tests/profile_test.php#L62-L163) | Đạt |
| Ẩn tên User ở màn hình nhỏ | [AppHeader.vue](../../../final-frontend/src/components/AppHeader.vue#L246-L251) | Ca 10, 18, [ảnh ở viewport 375 px](mobile.png) | Đạt |
| Lỗi xóa ảnh hoặc truy vấn sau commit | [Dọn ảnh và kiểm tra lại tham chiếu](../../../final-api/app/common/profile-avatar.php), [điểm gọi](../../../final-api/app/controller/profile.php#L231-L279) | Ca 16, 17, 45 và mô phỏng truy vấn lỗi rồi có người dùng lại ảnh trong PHP | Đạt |
| Phản hồi treo hoặc mất sau khi ghi | [Profile.vue](../../../final-frontend/src/components/Profile.vue#L116-L265), [kiểm tra phiên](../../../final-frontend/src/App.vue#L180-L184) | Ca 35, 36, 49 và [bốn test hết thời gian chờ](../../../final-frontend/tests/profile.test.js#L354) | Đạt |
| Cần chứng minh phiên cũ đã bị hủy | [Thư mục phiên tạm](../../../tests/no46-env.cjs#L113-L117), [kiểm tra trước và sau](../../../tests/no46.cjs#L300-L347) | Ca 30 kiểm tệp của PHP, một phiên đăng nhập độc lập và phiên hiện tại | Đạt |
| Dọn watcher, trigger và xử lý thư thử sai định dạng | [Khối finally](../../../tests/no46.cjs#L243-L263), [hộp thư](../../../tests/no46-env.cjs#L34-L66) | Ca 16, kiểm tra thư lỗi trước khi chạy đăng ký và xác nhận dọn môi trường | Đạt |
| Đọc JSON và multipart lặp giữa No3 và No5 | [Hàm đọc chung](../../../final-api/app/common/upload.php#L56-L67) | Ca 02, 06, 12–17, 39–41. Giữ nguyên kiểm tra loại và dung lượng ảnh của No3 | Đạt |

## Mở màn hình và hợp đồng API

Dùng User đã kích hoạt, đăng nhập tại `http://127.0.0.1:5173/`, bấm tên góc phải rồi chọn **My Profile**. Màn hình `http://127.0.0.1:5173/#profile`. API cùng hostname tại `http://127.0.0.1:8000/app/controller/`. Hai cổng do bộ thử mở tạm trong lúc chạy.

| Phương thức | Endpoint | Dữ liệu |
|---|---|---|
| GET | `session.php` | Khi kiểm tra nền ở No5, Vue gửi mã tùy chọn `profile_check`. Phản hồi phiên giữ nguyên cấu trúc. |
| GET | `profile.php` | Query `session_marker` theo phiên đã đăng nhập. Khi đối chiếu một lần lưu, Vue gửi thêm `save_id`. Nếu đang kiểm tra phiên, GET đọc lại kèm `profile_check` và nhận `data.session_checked` |
| POST | `profile.php` | Vue gửi multipart gồm `session_marker`, `name`, `original_name`, `save_id`. Khi tên gốc chứa CR hoặc LF, Vue gửi kèm `original_name_json` để giữ chính xác ký tự xuống dòng qua multipart. Nếu hai cách biểu diễn mâu thuẫn, PHP trả 409 `profile_conflict`. Khi chọn ảnh, gửi thêm `avatar`, `original_avatar_url` (rỗng khi chưa có ảnh). Vẫn hỗ trợ JSON khi chỉ sửa tên. Bỏ qua avatar nếu vắng, null hoặc chuỗi rỗng. Giá trị khác gửi ngoài phần tệp nhận 422 tại `errors.avatar` |
| POST | `profile-password.php` | JSON gồm `session_marker`, `current_password`, `new_password`, `password_confirm` |

Mỗi lần kiểm tra nền dùng một mã ngẫu nhiên riêng. PHP giữ mã gần nhất trong phiên User. Việc đối chiếu dựa trên khóa phiên PHP để xác định lần kiểm tra đã đọc dữ liệu trước GET hồ sơ hay chưa. Mã không dùng để xác thực hoặc chọn User. Nếu yêu cầu vẫn đang chờ mà mã không khớp, kể cả khi tab khác vừa kiểm tra phiên, Vue yêu cầu tải lại. `save_confirmed=true` ở thời điểm GET chưa đủ để báo thành công trong trường hợp này.

Vue tạo `save_id` riêng cho mỗi lần lưu. Sau khi commit, PHP giữ tối đa 10 mã gần nhất trong phiên cùng tên, URL ảnh đã ghi và kết quả dọn ảnh. Mỗi mã có hiệu lực 30 phút tính từ lúc lưu. PHP loại mã hết hạn khi ghi hoặc tra cứu lịch sử. Đây là giới hạn triển khai để kiểm soát dung lượng phiên. Mã này không dùng để xác thực hay chọn tài khoản. GET thông thường vẫn trả bốn trường. Với GET có `save_id`, PHP đối chiếu dữ liệu vừa đọc với lần ghi như sau.

| Trường hợp | Kết quả |
|---|---|
| Mã, tên và URL ảnh đều khớp | `save_confirmed=true`, hiện “Đã cập nhật hồ sơ.” |
| Đúng mã, tên hoặc ảnh đã thay đổi | `save_confirmed=false`, `save_superseded=true`. Header nhận dữ liệu hiện tại. Vue giữ phần nháp xung đột và ảnh đang chọn đến khi người dùng chủ động tải lại. |
| Mã lạ, hết hạn, bị loại khỏi lịch sử hoặc thiếu dữ liệu đối chiếu từ bản cũ | `save_confirmed=false`. Vue không tự gửi lại POST. Mã lạ không nhận cờ dọn ảnh của lần lưu khác. |

Ví dụ GET khi phiên khác đã ghi tiếp và lần lưu trước không tạo được dấu dọn ảnh.

```json
{"success":true,"code":200,"message":"OK","data":{"email":"an@example.test","name":"Bản hiện tại","avatar_url":"/web/avatar/example.png","session_marker":"[đã che]","save_confirmed":false,"save_superseded":true,"avatar_cleanup_failed":true},"errors":{}}
```

Hai trường `original_*` chỉ dùng để phát hiện xung đột trong lúc khóa dòng, không được dùng làm dữ liệu cập nhật. Client cũ không gửi hai trường này vẫn dùng được API. Khi hai bên cùng sửa một trường, Vue giữ bản nháp, báo 409 `profile_conflict` và cho người dùng chọn **Tải lại hồ sơ**. Lỗi 409 `session_changed` yêu cầu xác minh lại phiên.

Thời gian chờ tối đa cho mỗi lần kiểm tra phiên ở No5 hoặc thao tác trên form là 15 giây, tính cả bước lấy CSRF. Nếu mất phản hồi sau khi gửi, giao diện không tự gửi lại. Với hồ sơ, người dùng chọn **Tải lại hồ sơ** để đối chiếu bằng GET. Nếu GET đối chiếu bị gián đoạn khi chuyển tab, Vue nhắc tải lại và tiếp tục giữ nháp. Nếu bị gián đoạn trước khi lấy xong CSRF, cả hai form đều báo chưa gửi sau khi xác minh cùng phiên. Với mật khẩu, ứng dụng xóa ba ô và hướng dẫn đăng nhập lại để kiểm tra.

Sau khi DB đã lưu thành công, POST vẫn trả HTTP 200 và “Đã cập nhật hồ sơ.” kể cả khi dọn tệp thất bại. Với ảnh đã xóa, ảnh mặc định hoặc ảnh còn người dùng, API không thêm cờ. Khi tạo được dấu chờ, `data.avatar_cleanup_pending` là `true`. Máy chủ thử lại tối đa năm tệp mỗi lần đọc hoặc lưu hồ sơ hợp lệ, kiểm tra lại tham chiếu trước khi xóa. Nếu không tạo được dấu, API trả `data.avatar_cleanup_failed=true` và không trả cờ chờ dọn. Vue hướng dẫn báo quản trị viên. Cần kiểm tra tệp thủ công trong trường hợp này hoặc khi thư mục tạm bị dọn trước lúc thử lại. Sau rollback cũng áp dụng kiểm tra tham chiếu khi dọn ảnh mới.

Hai POST dùng `X-CSRF-Token` từ `csrf.php`. Client gửi cookie cùng request. ID do PHP lấy từ phiên. Ví dụ dưới đây đã lược thông tin phiên và dùng email giả.

```json
{"success":true,"code":200,"message":"OK","data":{"email":"an@example.test","name":"Nguyễn An","avatar_url":null,"session_marker":"[đã che]"},"errors":{}}
```

```json
{"success":true,"code":200,"message":"Đã cập nhật hồ sơ.","data":{"name":"Nguyễn An","avatar_url":null,"session_marker":"[đã che]"},"errors":{}}
```

```json
{"success":true,"code":200,"message":"Đã đổi mật khẩu.","data":{"session_version":2,"session_marker":"[đã che]"},"errors":{}}
```

```json
{"success":false,"code":422,"message":"Vui lòng kiểm tra dữ liệu.","data":null,"errors":{"new_password":"Mật khẩu mới phải khác mật khẩu hiện tại."}}
```

```json
{"success":false,"code":403,"message":"Vui lòng đăng nhập lại.","data":null,"errors":{"reason":"session_required"}}
```

```json
{"success":false,"code":409,"message":"Hồ sơ đã được cập nhật ở nơi khác. Vui lòng tải lại hồ sơ.","data":null,"errors":{"reason":"profile_conflict"}}
```

## Cách chạy lại

Lượt xác minh độc lập ngày 02/01/2027 chạy nguyên trạng tại e646975. Windows, PowerShell, PHP 8.6.0 CLI có Argon2id, MariaDB 10.4.32, Node 26.14.0, Vue 3.5.47, Vite 8.4.1, Playwright 1.66.1. Lượt kiểm lại dùng Chromium headless 161.0.8219.4; minh chứng của Vinh dùng Chromium 159.0.8154.113. Dùng `php` trên PATH và thư mục MariaDB `D:/xampp/mysql/bin` hoặc chỉ định `MARIADB_BIN`. Cần các cổng loopback 5173, 8000 và 33346 trống. Chạy từ gốc worktree, tuần tự.

Cần PHP hỗ trợ `PASSWORD_ARGON2ID` cho mật khẩu mới của No5. Kiểm tra `argon2id` trong danh sách thuật toán của PHP chạy API. Phiên bản này không thay schema, hash đã có, quy tắc đăng ký hoặc cách cấp lại mật khẩu của Admin.

```powershell
php -r 'echo implode(", ", password_algos()), PHP_EOL;'
php -l final-api/app/common/profile-avatar.php
php -l final-api/app/common/upload.php
php -l final-api/app/controller/register.php
php -l final-api/app/controller/session.php
php -l final-api/app/controller/profile.php
php -l final-api/app/controller/profile-password.php
php -l final-api/app/model/profile.php
php -l final-api/tests/profile_test.php
php tests/php/helpers.php
$previousFlag = $env:CRM_RUN_DB_TESTS
try {
    $env:CRM_RUN_DB_TESTS = '0'
    php final-api/tests/profile_test.php
    if ($LASTEXITCODE -ne 2) { throw 'Sai mã thoát khi tắt kiểm thử DB' }
} finally {
    $env:CRM_RUN_DB_TESTS = $previousFlag
}
Push-Location final-frontend
npm.cmd ci
node --test --test-forbid-only "tests/**/*.test.js"
npm.cmd run build
Pop-Location
npm.cmd ci --prefix tests
node --check tests/no46-env.cjs
node --check tests/no46.cjs
node --check tests/no46-matrix.cjs
node --check tests/no46-hold.cjs
node --test tests/no46-hold.test.cjs
node tests/no46.cjs
git diff --check
git status -sb
```

Bản chạy dùng `npm.cmd ci --no-audit --no-fund` và chỉ định `PW_EXECUTABLE_PATH` tới Chromium đã cài. Có thể dùng Chromium mặc định của Playwright nếu có sẵn. Đặt `NO46_SCREENSHOTS` thành `1` nếu muốn tạo lại sáu ảnh minh chứng. Để trống biến này khi chỉ chạy test. Các dòng `OK F27 ...`, `OK F29 ...`, `Draft matrix 62 / 62 clears 22`, `Intermediate avatars checked 8` và `81 groups passed` cùng mã thoát 0 xác nhận cả hai bộ đạt. Mỗi dòng `Mismatch` ghi số tổ hợp, luồng, các trường sửa và vị trí hiển thị sai.

[Trình dựng môi trường](../../../tests/no46-env.cjs) tạo datadir mới, DB `test46`, bản sao API, phiên, thư mục ảnh và bản build riêng dưới thư mục tạm. Đối chiếu tên DB, datadir, FK, múi giờ và marker của CLI với PHP server. Thử sai cấu hình để xác nhận trình kiểm từ chối trước khi nạp 01, 02, 03. Khi tắt cờ chạy DB, script PHP dừng với mã 2 trước khi mở kết nối. Chỉ bản sao cấu hình tạm dùng DB thử. Hộp thư thử chỉ nhận thư cục bộ trong bộ nhớ. Không cần tài khoản hoặc thư thật.

Runner tự gọi `php final-api/tests/profile_test.php` khi đúng điều kiện. [Script PHP](../../../final-api/tests/profile_test.php) kiểm đầu vào, biên Unicode, lỗi upload, phiên bản cũ, User khóa và đã xóa. Dữ liệu riêng của ca model được rollback. PHP tạo hai thư mục con riêng dưới thư mục tạm của lần chạy, chỉ xóa tệp do chính nó tạo. Kiểm tra F06 chạy trước 81 nhóm kiểm tra tích hợp và 62 tổ hợp và xác nhận một ảnh cùng dấu chờ từ thư mục khác không bị thay đổi. [Bộ HTTP và trình duyệt](../../../tests/no46.cjs) kiểm dọn ảnh của ứng dụng độc lập. Khối `finally` đóng tiến trình và xóa đúng thư mục tạm có dấu nhận diện. Không dùng DB làm việc.

## Biên bản 81 nhóm kiểm tra

Ảnh màn hình hẹp được chụp toàn trang khi đặt viewport 375 × 812. Ảnh PNG rộng 360 px sau khi trình duyệt trừ thanh cuộn dọc.

Số ca khớp thứ tự PASS của [no46.cjs](../../../tests/no46.cjs). Ca 19–29 đều kiểm HTTP 422, thông báo ngay dưới từng ô và so sánh trong bộ nhớ để xác nhận mật khẩu đã lưu, phiên bản và ID phiên không đổi. Không xuất những giá trị đó.

| Ca | Dữ liệu và bước thực hiện | Mong đợi | Thực tế trên Vue, HTTP và DB | Kết quả và minh chứng |
|---|---|---|---|---|
| 01 | Chưa đăng nhập, gọi GET và hai POST | Từ chối trước kiểm CSRF | Cả ba trả 403 `session_required` | Đạt |
| 02 | Đăng ký hai User, mở hai liên kết kích hoạt rồi tạo cùng mã KH00001 | Hai chủ độc lập | Validate 200, tạo 201, kích hoạt 200, SQL có hai User hoạt động | Đạt |
| 03 | Admin mở menu và gọi ba API | Giữ menu Admin | Đúng login ID, chỉ Logout, cả ba trả 403 `wrong_role` | Đạt |
| 04 | User yêu cầu cấp lại, Admin xử lý No2 | Mật khẩu trong thư dùng được | Nhận thư cục bộ và đăng nhập 200 | Đạt |
| 05 | Bấm tên, bấm ngoài, mở My Profile | Avatar và menu đúng No5 | Icon 32 × 32, đóng/mở đúng, thời gian đúng mẫu, email chỉ đọc, không có checkbox xóa ảnh | Đạt |
| 06 | Truyền ID khác trên GET/POST, email, role, status, lưu không đổi, sai kiểu, bỏ CSRF và đổi marker | Không ghi chéo, đúng mã | GET chỉ trả bốn trường của A, SQL B không đổi, lưu lại 200, tên mảng 422, CSRF 403, marker 409 | Đạt |
| 07 | Tên rỗng | Bắt buộc | 422 “Hãy nhập tên hiển thị.”, SQL giữ nguyên | Đạt |
| 08 | Ba dấu cách | Bắt buộc | Cùng lỗi ca 07 | Đạt |
| 09 | 51 ký tự Đ | Quá giới hạn | 422 “Không nhập quá 50 ký tự.” | Đạt |
| 10 | 50 ký tự Đ có khoảng trắng hai đầu | Lưu đúng 50 ký tự | 200, form, header, DB khớp, F5 giữ tên | Đạt |
| 11 | Tên chứa thẻ định dạng | Chỉ hiện văn bản | Header không tạo phần tử HTML, sau đó khôi phục tên mẫu | Đạt |
| 12 | PNG 2.097.152 byte, gửi cờ xóa kèm tên và gửi riêng | Lưu ảnh, bỏ qua cờ xóa | Tên tệp duy nhất, đúng byte, header tròn sau lưu và còn ảnh sau F5. Chỉ cờ xóa thiếu tên nhận 422 | Đạt |
| 13 | PNG 2.097.153 byte | Quá dung lượng | 422 “Avatar không vượt quá 2MB.”, giữ ảnh cũ | Đạt |
| 14 | PNG đổi đuôi jpg | Phát hiện MIME lệch | 422 “Avatar phải là ảnh jpg, jpeg, png hoặc gif.”, không có tệp mới | Đạt |
| 15 | PNG đổi đuôi txt | Sai đuôi | Cùng lỗi ca 14 | Đạt |
| 16 | Lint, helpers, npm, build, CI đúng SHA | Đạt local trên e646975 và CI 5/5 đúng SHA |
| 17 | Mô tả và bằng chứng theo #40 | Có SHA, môi trường, lệnh, số ca, SQL và ảnh. Mô tả PR cập nhật theo bản nghiệm thu |
| 18 | F5 ở 375 × 812 | Form không tràn | Tên User hiển thị, bấm tên mở và đóng menu, ảnh 32 px, đúng URL, không cuộn ngang | [Đạt](mobile.png) |
| 19 | Cả ba ô trống | Ba lỗi bắt buộc | Hiện đủ ba lỗi theo trường | [Đạt](validation.png) |
| 20 | Trống mật khẩu hiện tại | Bắt buộc | “Hãy nhập mật khẩu hiện tại.” | Đạt |
| 21 | Trống mật khẩu mới, có xác nhận | Bắt buộc và xác nhận lệch | “Hãy nhập mật khẩu mới.” và “Mật khẩu nhập lại không khớp.” | Đạt |
| 22 | Trống xác nhận | Bắt buộc | “Hãy nhập lại mật khẩu mới.” | Đạt |
| 23 | Mật khẩu hiện tại sai | Từ chối | “Mật khẩu hiện tại không đúng.” | Đạt |
| 24 | Mật khẩu mới 7 ký tự | Quá ngắn | “Mật khẩu từ 8 đến 32 ký tự.” | Đạt |
| 25 | Mật khẩu mới 33 ký tự | Quá dài | Cùng lỗi ca 24 | Đạt |
| 26 | Chỉ có số | Thiếu chữ | “Mật khẩu phải có cả chữ và số.” | Đạt |
| 27 | Chỉ có chữ | Thiếu số | Cùng lỗi ca 26 | Đạt |
| 28 | Cả ba ô giống mật khẩu được cấp | Cấm trùng | “Mật khẩu mới phải khác mật khẩu hiện tại.” | Đạt |
| 29 | Xác nhận khác mật khẩu mới | Từ chối | “Mật khẩu nhập lại không khớp.” | Đạt |
| 30 | Đổi từ mật khẩu No2 sang 8 ký tự khi có hai phiên | Đổi ID, giữ đúng User hiện tại | 200 “Đã đổi mật khẩu.”, xóa ba ô, ID đã đổi, tệp phiên cũ biến mất, tệp phiên mới tồn tại, version tăng một, phiên độc lập bị từ chối, phiên hiện tại vẫn đọc đúng email | [Đạt](password.png) |
| 31 | Mất xác nhận COMMIT đổi mật khẩu sau khi DB ghi | Không gửi lại, buộc xác minh bằng đăng nhập | Một POST, xóa ba ô, khóa gửi. Hash và session_version khớp kết quả đăng nhập | Đạt |
| 32 | Mất xác nhận COMMIT đổi mật khẩu trước khi DB ghi | Rollback giữ hash và phiên bản | Một POST, xóa ba ô, khóa gửi. Mật khẩu cũ đăng nhập được | Đạt |
| 33 | Hai phiên cùng User đổi mật khẩu qua hai worker | Chỉ một giao dịch được ghi | Hai PID có thời gian chồng nhau. Một 200, một 403 session_required. Phiên bản tăng một lần, chỉ mật khẩu thắng đăng nhập được | Đạt |
| 34 | Logout, đăng nhập lại, đổi sang 32 ký tự, logout, đăng nhập lại | Chỉ mật khẩu mới dùng được | Ba API trả 403 sau logout, mật khẩu trước trả 401 ở login, mật khẩu mới vào được | Đạt |
| 35 | Ngắt GET một lần, bấm Thử lại | Không mở form rỗng | Hiện lỗi và nút thử lại, lần tải sau đúng tên | [Đạt](retry.png) |
| 36 | Giữ phản hồi CSRF và POST, chỉ sửa tên | Khóa ô đang lưu và gửi chéo | Hai giai đoạn đều khóa tên và ảnh, không báo thành công sớm, DB, header và form cùng tên chuẩn hóa, ảnh giữ nguyên | Đạt |
| 37 | Admin khóa khi A đang mở form, A lưu | Không cho ghi | 403 `session_required`, quay về đăng nhập, SQL giữ nguyên sau khóa. Kiểm ba API rồi mở khóa bằng No2 | Đạt |
| 38 | Giữ phản hồi lưu của A, tab khác logout và đăng nhập B | Không áp dụng phản hồi cũ | A đã lưu trước khi chuyển, B vẫn đúng email và tên, không có mật khẩu hay thông báo thành công cũ. Các dòng admins không đổi | Đạt |
| 39 | B tải JPG thật | Dùng được | 200, URL và tên tệp đúng đuôi, giữ ảnh A | Đạt |
| 40 | B tải JPEG thật | Dùng được | 200, thay đúng tệp của B, giữ ảnh A | Đạt |
| 41 | B tải GIF thật | Dùng được | 200, thay đúng tệp của B, giữ ảnh A | Đạt |
| 42 | B nhập U+FEFF, sau đó nạp một bản ghi cũ chỉ có ký tự này | Báo bắt buộc và vẫn cho sửa dữ liệu cũ | 422 đúng ô, DB không đổi. Mở lại dữ liệu cũ thấy đủ hai form và sửa tên thành công | Đạt |
| 43 | Hai tab cùng B, tab kia đổi tên. Quay lại tab đầu và chỉ đổi ảnh | Tên mới xuất hiện ở cả header và form | Tên sau lưu khớp DB, chỉ tệp ảnh thay đổi | Đạt |
| 44 | Đổi tên qua API sau khi tab chọn ảnh. Lặp lại khi tab đang sửa cả tên | Giữ tên mới khi chỉ thay ảnh, báo xung đột nếu cả hai sửa tên | Lần đầu 200 giữ tên mới. Lần hai 409, giữ nháp và tệp chọn, thư mục không phát sinh tệp, tải lại đồng bộ tên | Đạt |
| 45 | Giữ ảnh cũ bằng khóa đọc Windows, thay ảnh rồi nhả khóa và F5 | Giữ kết quả đã lưu, thử dọn lại | 200 đúng câu báo, có cảnh báo riêng. DB trỏ ảnh mới. Sau F5 chỉ còn ảnh hiện hành của A và B | Đạt |
| 46 | B đổi sang mật khẩu gồm bảy chữ Việt và một số, đăng xuất rồi đăng nhập lại | Chấp nhận 8 ký tự có chữ và số | Đổi mật khẩu 200 và đăng nhập thành công | Đạt |
| 47 | Không có sự kiện storage, giữ phản hồi lưu của B, tab kia chuyển sang A. Trả phản hồi B trước kết quả kiểm tra phiên | Ẩn dữ liệu trong khi chờ, trả đúng A ngay trên trang hiện tại | Không điều hướng tab đầu, không có sự kiện storage. Tên và email đúng A, mật khẩu rỗng, không báo thành công cũ. Dòng Admin giữ nguyên | Đạt |
| 48 | Hai nơi cùng thay ảnh A từ một ảnh gốc | Ngăn ghi đè ảnh vừa lưu | 409 trước khi di chuyển tệp, DB và thư mục chỉ giữ đúng ảnh, tải lại cập nhật header | Đạt |
| 49 | Gửi cả tên lẫn ảnh, để PHP lưu xong rồi ngắt phản hồi POST trước khi trình duyệt nhận dữ liệu | Không tự gửi lại, chỉ báo thành công khi xác nhận đúng lần ghi | Khóa lưu, cho tải lại bằng GET. Header, form và SQL cùng tên mới, DB có ảnh mới, tệp chọn đã được xóa sau GET xác nhận. Chỉ có một POST | Đạt |
| 50 | F01 · A đổi mật khẩu 32 ký tự Unicode dài hơn 72 byte, đăng xuất rồi đăng nhập No1 | Lưu đủ mật khẩu trong cột hiện tại, tăng phiên bản một lần | HTTP 200, hai form hiện đúng thông báo của từng thao tác. SQL xác nhận Argon2id, tăng đúng một phiên bản, No1 vào lại đúng hồ sơ A | Đạt |
| 51 | F02 · Chọn ảnh kèm tên mới, chặn POST trước PHP, làm lỗi GET đầu rồi thử lại | Giữ tên, tệp và preview cho tới khi chủ động lưu | DB và thư mục giữ nguyên, qua hai lần GET vẫn cùng bản nháp. Lưu lại 200, header đúng tên, tệp chọn được xóa | Đạt |
| 52 | F03 · Rời Profile, giữ phản hồi phiên của Home rồi bấm Back | Hồ sơ tự kiểm tra phiên mới và mở được dù Home chưa trả lời | Hiện đúng tên trước khi thả phản hồi Home trong giới hạn kiểm 5 giây. Email vẫn đúng khi thả phản hồi cũ | Đạt |
| 53 | F04 · Giữ CSRF rồi phát sự kiện focus, thả phản hồi và bấm lưu lại | Không mất nháp, thông báo chưa gửi | Trước khi bấm lại không có POST và DB không đổi. Bấm lại có đúng một POST, header đồng bộ | Đạt |
| 54 | F05 · Gây 422 với tên 51 ký tự, khôi phục giá trị ban đầu, cập nhật ở nơi khác rồi focus | Không gắn lỗi cũ vào tên mới hợp lệ | Header và input hiện tên mới. Không còn lỗi chung hay lỗi trường, `aria-invalid` là `false` | Đạt |
| 55 | F07 · Khóa tệp cũ và chặn thư mục chứa dấu dọn ảnh | Không hứa thử lại khi không ghi được dấu | 200, tên tệp mới trong DB khớp header. Giao diện hướng dẫn báo quản trị viên. Tệp cũ còn lại trong môi trường thử đến bước dọn cuối | Đạt |
| 56 | F10 · Gửi object, mảng JSON và chuỗi multipart làm avatar, rồi thử null và chuỗi rỗng | Sai kiểu nhận 422 theo trường, rỗng giữ ảnh | Ba lần 422 với đúng thông báo avatar, hai lần 200. Dòng SQL và danh sách tệp giữ nguyên | Đạt |
| 57 | F11 · Khóa ảnh cũ, làm mất phản hồi lưu rồi GET theo mã lần ghi | Báo đúng tình trạng dọn ảnh | GET xác nhận, hiện thành công và chờ dọn. Sau mở khóa, GET tiếp theo dọn được ảnh và hết cờ chờ | Đạt |
| 58 | F11 · Khóa ảnh, chặn tạo dấu và làm mất phản hồi POST | Báo cần quản trị viên hỗ trợ | Đúng mã có cảnh báo, ảnh cũ còn trên đĩa. Mã cũ không nhận cảnh báo, GET thường có đúng bốn trường | Đạt |
| 59 | F12 · Tên ban đầu chỉ có U+FEFF, cập nhật tên hợp lệ từ nơi khác rồi focus | Không xung đột giả | Header và form nhận tên mới, hết lỗi, có thể lưu | Đạt |
| 60 | F13 · Ngắt POST trước PHP, giữ GET đối chiếu rồi focus | Hướng dẫn thử lại vẫn hiện | Khóa lưu đến lần kiểm tra tiếp theo, tên và ảnh xem trước được giữ nguyên, SQL chưa đổi | Đạt |
| 61 | F08 · Đổi tham số trên cùng route, giữ phản hồi phiên cũ rồi lưu tên và ảnh | Phản hồi muộn không làm header quay lại dữ liệu cũ | Xác nhận phản hồi chứa tên và URL ảnh cũ. Tên và ảnh trên header vẫn khớp form và SQL | Đạt |
| 62 | F15 · Hai phiên cùng tài khoản, phiên sau chỉ đổi tên rồi thử riêng chỉ đổi ảnh | Chỉ xác nhận khi mã và dữ liệu cùng khớp | Đúng mã và dữ liệu nhận xác nhận. Sau mỗi thay đổi, GET trả dữ liệu mới, `save_confirmed=false`, `save_superseded=true`. Mã lạ không nhận cờ thay thế | Đạt |
| 63 | F14 · Giữ GET hồ sơ, cập nhật tên và ảnh từ phiên khác rồi nhận thông tin phiên mới trước | Không khôi phục dữ liệu cũ | Ảnh cũ đã xóa. Form, header và SQL cùng tên và ảnh mới | Đạt |
| 64 | F16 · Cập nhật ở phiên khác, từ `#profile?id=14` chọn My Profile | Đồng bộ cả form ngay cả khi component vẫn mở | Tên và URL ảnh ở form và header khớp SQL. Không báo xung đột giả | Đạt |
| 65 | F14 · Giữ phản hồi POST sau commit, phiên khác ghi tiếp rồi cho phản hồi cũ về | Không ghi đè header, không báo thành công nhầm | Cảnh báo hồ sơ đã thay đổi, giữ tên gửi và ảnh xem trước. Bấm tải lại thì cả hai trường khớp SQL | Đạt |
| 66 | F15 · Khóa ảnh, chặn tạo dấu, mất phản hồi POST, phiên khác đổi cả tên và ảnh | Vẫn báo lỗi dọn ảnh và cho người dùng quyết định bỏ nháp | GET trả cờ thay thế và lỗi dọn tệp. Header nhận tên mới, tệp đang chọn còn nguyên đến khi chủ động tải lại. Không có banner thành công | [Đạt](conflict.png) |
| 67 | F17 · Đăng ký và kích hoạt User có U+00A0 ở hai đầu tên, chỉ thay ảnh, F5 rồi đổi tên | Chỉ chuẩn hóa khi thực sự sửa tên | Tên trong SQL giữ nguyên từng byte khi thay ảnh, form và header sau F5 giữ đúng tên gốc. Đổi tên có chủ đích thì bỏ khoảng trắng hai đầu. Bảng Admin không đổi | Đạt |
| 68 | F18 · Giữ POST đã ghi, phiên khác đổi tên và ảnh, giữ GET phiên mới rồi trả POST trước | Chỉ hiển thị kết quả đã đối chiếu | Header khớp ảnh và tên mới. Không báo thành công, giữ bản nháp và ảnh xem trước. Tải lại đồng bộ form với SQL | Đạt |
| 69 | F19 · Tab đầu mất phản hồi sau khi lưu ảnh và dọn ảnh thất bại, tab cùng phiên lưu tên | Chỉ mã của tab đầu nhận cảnh báo | Tab hai giữ ảnh mới và không nhận cảnh báo. Tab đầu nhận `save_superseded=true` và `avatar_cleanup_failed=true`, giữ ảnh xem trước và thấy hướng dẫn báo quản trị viên đến khi tải lại | Đạt |
| 70 | F20 · Giữ GET xác nhận A, phiên khác ghi B, bắt đầu kiểm tra phiên mới rồi trả GET trước | Không báo thành công sai, không quay về ảnh đã xóa | Header nhận B. Tên nháp và ảnh xem trước A còn nguyên. Lần tải lại đầu xác nhận xung đột, lần tiếp theo đồng bộ form với B | Đạt |
| 71 | F21 · Lưu tên 50 ký tự có LF, CRLF hoặc CR qua JSON, F5, chỉ thay ảnh rồi đổi tên qua form | Không đếm thêm ký tự do multipart, cho phép đổi tên | Cả ba tên giữ nguyên từng byte khi thay ảnh. Đổi tên trả 200, form và header khớp SQL sau khi lưu và sau F5 cuối cùng | Đạt |
| 72 | F21 · Sửa tên khi phiên khác đổi LF thành CRLF | Nhận ra thay đổi thật dù ô nhập một dòng hiển thị giống nhau | HTTP 409 `profile_conflict`, giữ nháp, không ghi đè CRLF trong SQL | Đạt |
| 73 | F22 · Giữ yêu cầu phiên trước PHP, GET đối chiếu đọc A, phiên khác ghi B, sau đó PHP đọc B và trả kết quả phiên sau GET | Không hiển thị A như kết quả cuối cùng | GET trả `save_confirmed=true` và `session_checked=false`. Không hiện thành công. Header nhận B, giữ tên nháp và ảnh xem trước A. Đọc lại xác nhận xung đột rồi tải B | Đạt |
| 74 | F23 · Nhận 409 khi phiên khác đổi cả tên và ảnh, sau đó focus. Thử với và không có ảnh đang chọn | Cập nhật ảnh chưa sửa, giữ các trường người dùng đang nhập | Header trỏ đúng ảnh mới. Không chọn tệp thì preview khớp header. Nếu đã chọn ảnh, giữ tệp và preview. Cả hai lần đều giữ nháp tên, khóa lưu đến khi tải lại | Đạt |
| 75 | F29 · Giả lập mất xác nhận COMMIT khi thay ảnh, gồm cả ảnh cũ dùng chung | Kiểm tra cả hai tệp trên yêu cầu tiếp theo | 3/3 tình huống khớp SQL và thư mục ảnh. Không còn dấu sau GET, không xác nhận nhầm lần lưu | Đạt |
| 76 | F30 · Chỉ đổi tên, rollback | Giữ tên nháp | GET giữ tên cũ trên header. Bấm lưu lại thành công | Đạt |
| 77 | F30 · Chỉ đổi tên, đã commit | Đồng bộ tên | GET cập nhật header. F5 giữ tên mới, chỉ một POST | Đạt |
| 78 | F30 · Chỉ đổi ảnh, rollback | Giữ tệp đã chọn | GET giữ ảnh cũ trên header. Bấm lưu lại thành công | Đạt |
| 79 | F30 · Chỉ đổi ảnh, đã commit | Đồng bộ ảnh, giữ nháp | GET cập nhật header. Tải lại lần hai nhận ảnh server, chỉ một POST | Đạt |
| 80 | F30 · Đổi cả hai, rollback | Giữ tên và ảnh nháp | GET giữ dữ liệu cũ trên header. Bấm lưu lại thành công | Đạt |
| 81 | F30 · Đổi cả hai, đã commit | Đồng bộ cả hai trường | GET cập nhật tên và ảnh. Tải lại lần hai nhận hồ sơ server, chỉ một POST | Đạt |

## SQL đối chiếu

Dùng trên DB thử sau khi tạo dữ liệu và trước khi dọn. Trong runner, các kiểm tra nằm cạnh thao tác tương ứng. Câu lệnh dưới đây chỉ lấy dữ liệu mẫu có thể hiển thị.

```sql
SELECT DATABASE(), @@foreign_key_checks;
SELECT HEX(name) AS name_bytes, avatar FROM users WHERE email = 'legacy@example.test';
SELECT u.name, u.email, u.status, CHAR_LENGTH(u.name) AS name_length,
       u.avatar, u.session_version, c.code
FROM users u
JOIN customers c ON c.user_id = u.id
WHERE u.email IN ('an@example.test','binh@example.test') AND c.code = 'KH00001'
ORDER BY u.email;

SELECT email, session_version, password LIKE '$argon2id$%' AS uses_argon2id
FROM users
WHERE email = 'an@example.test';

SELECT avatar, COUNT(*) AS owners
FROM users
WHERE avatar <> '' AND email IN ('an@example.test','binh@example.test')
GROUP BY avatar;
```

Ca 56 so cả dòng dữ liệu và thư mục ảnh. Ca 60 kiểm cả dòng trước khi người dùng gửi lại. Ca 61 đối chiếu tên và tên tệp sau khi trả phản hồi cũ. Ca 62–66 dùng hai phiên riêng của cùng một User. Ca 67 dùng User thử thứ ba là `legacy@example.test`. Chạy truy vấn HEX ở ca này trước và sau khi chỉ thay avatar, rồi sau khi sửa tên. Ca 68 xác nhận tệp của lần ghi đầu đã bị xóa và header trỏ đến ảnh mới trong SQL. Ca 69 cố ý làm lỗi cả xóa ảnh lẫn tạo dấu. Tệp cũ còn trong môi trường thử cho tới khi runner dọn dẹp.

Ca 70 so tên và ảnh của bản B với SQL sau khi tệp A bị xóa. Ca 71 so `HEX(name)` với chuỗi UTF-8 gốc ngay sau mỗi lần thay ảnh. Ca 72 xác nhận dữ liệu trong DB vẫn chứa CRLF của phiên vừa ghi sau khi yêu cầu đổi tên bị từ chối. Ca 73 và 74 kiểm tra tệp cũ đã bị xóa, so tên và đường dẫn ảnh với bản ghi User sau khi tải lại.

Tại ca 10 tên dài 50 ký tự. Ca 16 so toàn bộ dòng trước/sau, chỉ lưu kết luận khớp. Ca 17 còn hai tên tệp riêng biệt, mỗi tên tương ứng một chủ. Tại ca 30 phiên bản tăng đúng một. Cuối ca 41 A giữ PNG, B có GIF. Sau ca 45 B dùng PNG, chỉ còn hai ảnh đang được tham chiếu. Ca 48 giữ đúng ảnh mới nhất. Sau ca 49 DB và form hiển thị cùng tên dù trình duyệt đã mất phản hồi ghi. Tại ca 50 chỉ đối chiếu thuật toán và phiên bản. Ca 51 so sánh toàn bộ dòng và thư mục trước khi bấm lưu lại. Ca 55 cố ý làm lỗi cả xóa và tạo dấu, xác nhận tệp cũ vẫn còn trước khi hủy môi trường thử.

## Đối chiếu 18 mục #46 theo thứ tự GitHub

| Mục | Yêu cầu | Kết quả hoặc việc tiếp theo |
|---|---|---|
| 1 | Hồ sơ đúng chủ, email chỉ đọc, hai thao tác | Đạt 05–06, 49, 51, 71–72 |
| 2 | Header, menu, giờ đăng nhập, Admin | Đạt 03, 05, 10, 12, 18, 34 |
| 3 | Tên và kiểm định avatar như No3 | Đạt 07–15, 39–42, 54, 56, 59, 67, 71–72 và PHP |
| 4 | Tệp duy nhất, rollback, đồng bộ sau lưu | Đạt F27, F28, F29, 12–18, 36, 43–45, 48–49, 51, 53, 55, 57–58, 61–71, 73–81 và M01–M62 |
| 5 | Ba ô mật khẩu và lỗi từng trường | Đạt 19–30, 46, 50 |
| 6 | Lưu mật khẩu, đổi ID phiên, giữ Admin | Đạt 30–34, 38, 46–47, 50, 55, 61, 67 |
| 7 | Xác thực, PDO, phân quyền, JSON | Đạt 01, 03, 06, 16, 37, 49, 51, 55–58, 62, 66 |
| 8 | Thử tên, ảnh, F5, menu, ID | Đạt 05–12, 17–18, 34, 36, 42–44, 48–49, 51, 54, 59, 61, 63–68, 70–74 và M01–M62 |
| 9 | Biên dung lượng, MIME, lỗi upload và SQL | Đạt F27, F28, F29, 12–17, 39–41, 45, 48, 55–58, 63, 66–67, 69, 73–75. PHP giả lập mã upload lỗi một phần và vượt giới hạn cấu hình |
| 10 | Biên mật khẩu và mật khẩu No2 | Đạt 04, 19–34, 46, 50 |
| 11 | Phiên, logout, khóa khi mở | Đạt 30–34, 37, 46, 50 |
| 12 | API trực tiếp, hai User, CSRF | Đạt 01–06, 30–34, 37–38, 53 |
| 13 | Mạng chậm, thử lại, hai tab, màn hình hẹp, văn bản | Đạt 10–11, 18, 35–38, 43–44, 47–49, 51–54, 57–66, 68–74, 76–81, M01–M62 và test quá hạn |
| 14 | Test hồi quy và minh chứng Vue → PHP → DB | Đã bổ sung test PHP lỗi kép, ca 75 mất xác nhận COMMIT, sáu ca Vue 76–81, M01–M62 gồm 8 ca kiểm ảnh trung gian và test Vue, đã có trong bản nghiệm thu |
| 15 | DB riêng, FK, marker hai phía, dọn dữ liệu | Đạt F06, F09. Kiểm riêng hai nhánh lỗi và thứ tự trả phản hồi của runner và xác nhận dọn môi trường sau mỗi lần chạy |
| 16 | Lint, helpers, npm, build, CI đúng SHA | Đạt local trên e646975 và CI 5/5 đúng SHA |
| 17 | Mô tả và bằng chứng theo #40 | Có SHA, môi trường, lệnh, số ca, SQL và ảnh. Mô tả PR cập nhật theo bản nghiệm thu |
| 18 | Review chéo, merge, PROGRESS, đóng issue | Chờ duyệt, chưa thực hiện |

**Độ ổn định của lượt kiểm lại.** Lượt đầu trên Chromium 156.0.8078.4 dừng tại thao tác focus của ca 74 sau khi đã qua ca 73. Runner đã dọn môi trường. Lượt kiểm lại trên Chromium headless 161.0.8219.4 chạy nguyên trạng, đạt 81/81 nhóm và 62/62 tổ hợp, thoát 0 và dọn môi trường. Không sửa mã ứng dụng hoặc runner. Minh chứng của Vinh dùng Chromium 159.0.8154.113.

**Giới hạn và bàn giao.** Máy Windows chạy Chromium và thư thử cục bộ. Chưa kiểm nhà cung cấp email ngoài, trình duyệt khác hoặc ép PHP lỗi khi đổi ID phiên. Nếu PHP không thể đổi ID sau khi DB đã commit, ứng dụng yêu cầu đăng nhập lại. Ca quá hạn dùng tín hiệu hủy mô phỏng trong Vue. Ca 52 dùng Back trong Chromium. Ca 53, 54, 59 và 60 phát sự kiện focus trong trình duyệt để kiểm soát thời điểm, còn ca 47 và 69 dùng hai tab thật. Ca mất phản hồi sau ghi và ca khóa tệp chạy trên hệ thống thật trong môi trường cô lập. Sau khi duyệt, Hưng cập nhật nhánh và PR, đối chiếu CI đúng SHA, Vinh review. Nhóm xử lý góp ý, ghép main và cập nhật PROGRESS với bằng chứng trước khi đóng #46.
