# #49 · Đối chiếu PR #83 và phần Hưng

Kiểm ngày **02/01/2027 (+07)**. GitHub trả #49 đang mở, chưa có bình luận. Vinh (`huyvinh005`) đã mở PR #83, head `bf46cafa0a3b6e257350551a8f22ffb6472a41e4`, chưa có bình luận hoặc review mới tại thời điểm đọc. PR ghi rõ **SHA nghiệm thu `bd5b78ae7b7787cb6b8057ff044834c1e3639c70`**, trùng `origin/main` sau fetch và mốc của phần Uyên. Đây là SHA nền Vinh dùng để tổng hợp. PR còn chờ xác nhận phần A/C, review của Uyên và ghép. [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) · [PR #83](https://github.com/ngynneyu/team_19_no_3/pull/83) · [Biên bản Vinh tại head](https://github.com/ngynneyu/team_19_no_3/blob/bf46cafa0a3b6e257350551a8f22ffb6472a41e4/docs/testing/issue-49-regression/README.md)

| Ca | Bằng chứng Hưng | Đối chiếu SHA nền và phần còn chờ |
|---|---|---|
| KT-01 | Hưng tự ghi nhận trên `974a72f` tại T4, gồm `auth_session` 11/11, `logout_home` 6/6 và guest 401. | #83 có kết quả Vinh trên `bd5b78a`: hai Home, F5, logout 401, CRM 403, khóa/mở và chống phản hồi cũ khi đổi phiên. Còn chờ Hưng xác nhận phần A tại #49. [Hưng ở #40](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8156058260) · [Log Vinh](https://github.com/ngynneyu/team_19_no_3/blob/bf46cafa0a3b6e257350551a8f22ffb6472a41e4/docs/testing/issue-49-regression/results.txt) |
| KT-03 · Luồng thư và reset | Hưng chạy PHP với SMTP loopback trên `974a72f`: 356 assertions, reset đồng thời nhận một thư. Bình luận ghi chưa chạy hai thư thật trong lượt ấy. | #83 dẫn CI cùng SHA: No3 90, No4 53, quên mật khẩu 90, No2 123. Có kiểm token sai/hết hạn/đã dùng, lần thứ sáu trả 429, reset đồng thời và rollback lỗi gửi. Uyên xác nhận đã **kiểm hộ Hưng** hai thư Gmail ngoài (kích hoạt và cấp lại) ở T4 `18cb892`. Dùng kết quả này cho mục thư thật của phần A; CI trên `bd5b78a` là bằng chứng riêng cho các nhánh SMTP nội bộ. Không có lượt gửi Gmail mới trên SHA nền. [Hưng ở #40](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8156058260) · [CI SHA nền](https://github.com/ngynneyu/team_19_no_3/actions/runs/53299577000) · [Hồ sơ hai thư T4](../issue-40-uyen/t4-3012.md#kt-03--gmail-ngoài) |
| KT-03 · No5 | Hưng cập nhật hai ca mất xác nhận COMMIT và ca tranh chấp đổi mật khẩu ở `e646975`, đã kiểm cú pháp và đề nghị chạy độc lập do thiếu MariaDB/Playwright. | Vinh chạy 81/81 nhóm và 62/62 tổ hợp trên `e646975` rồi duyệt #81. Sự khác biệt từ `e646975` tới `bd5b78a` ở các đường dẫn ứng dụng và runner No5 đã kiểm bằng git diff, không có thay đổi. #83 cũng ghi nhận lượt chạy trên nền `bd5b78a`. Còn chờ Hưng xác nhận phần A tại #49. [Hưng cập nhật #81](https://github.com/ngynneyu/team_19_no_3/pull/81#issuecomment-8305090158) · [Vinh chạy độc lập](https://github.com/ngynneyu/team_19_no_3/pull/81#issuecomment-8306798710) · [Review #81](https://github.com/ngynneyu/team_19_no_3/pull/81#pullrequestreview-6590089340) |
| KT-08 | Hưng review #79 tại `b8ed162`, đối chiếu tổng cả 12 đơn 1.500.000đ, 10 dòng đầu 1.250.000đ, quyền truy cập và preset No6/11. Review ghi nhận 5 check CI trên PR. | #83 có kết quả Vinh trên `bd5b78a` cộng bản sửa test Home, gồm hai múi giờ, 10+10 dòng và hai liên kết. Review #79 là bằng chứng đối chiếu của Hưng tại T5, còn thiếu đồng kiểm/xác nhận riêng của Hưng trên SHA chung tại #49. [Review Hưng ở #79](https://github.com/ngynneyu/team_19_no_3/pull/79#pullrequestreview-6558894229) |

## Lượt chạy Uyên trên SHA nền

So `git diff --exit-code origin/main -- final-api final-frontend database` trước chạy. Hai lượt tích hợp đầu dùng bản sửa thu stdout SQL 05 `4264cca`. Lượt sau dùng cả stdin/stdout dạng tệp riêng trong runner `4c34b28`. Mã ứng dụng và SQL 05 không đổi. Với No12/13, No11 và Home, dùng đúng hai blob test ở head #83, `725ffdd444110f251143fa162784cc5bb63db465` và `e4c461ac204b339f181b4d97f980ba7e3ee30f72`. Một sửa chờ Home render trước bước mở form mới. Sửa kia kiểm heading, tên và email của đúng User trên No5 trong ca Home. [Diff #83](https://github.com/ngynneyu/team_19_no_3/pull/83/files)

| Bộ | Kết quả chạy lại |
|---|---|
| Tích hợp SQL 05 · `node tests/no50.cjs --integrated --upgrade --checks --t2` | **60/60**, T2 **5/5**, Vue **412/412**, build đạt. Đủ 10 chuyển tiếp chăm sóc, TinyUp/TinyDown và 10.001 đơn. Exit 0, khôi phục số dòng seed và dọn DB thử. [Log](retest-pr83/integrated.txt) |
| SQL CLI · `node tests/no50.cjs --sql --upgrade` | **31/31**, exit 0. [Log](retest-pr83/sql.txt) |
| No6–9 và hành trình T4 · `NO40=1 node tests/no35.cjs` | **74/74**. [Log](retest-pr83/no40.txt) |
| No12 và No12/13 · `node tests/no35.cjs` với `NO37=1` ở lượt sau | **73/73** và **132/132**. [No12](retest-pr83/orders.txt) · [No12/13](retest-pr83/no37.txt) |
| No11 · `NO39=1 node tests/no35.cjs` | **87/87**. [Log](retest-pr83/no39.txt) |
| No14 · `node tests/no47.cjs` | **58/58**. [Log](retest-pr83/report.txt) |
| Home · runner cục bộ trên hai tệp test #83 | **51/51**, gồm Hồ sơ No5 và chuyển tab khi GET cũ đang chờ. [Log](retest-pr83/home.txt) |
| Số tiền hai chủ và ca biên No6–9 | Exit 0. U1 **3 / 600.000 / 350.000 / 250.000**, DB khôi phục sau chạy. [Log](retest-pr83/money.txt) |
| PHP | Lint **62/62**, helpers exit 0. [Log](retest-pr83/php.txt) |

Ma trận đạt **33/36**, gồm **32/32** nhóm trực tiếp của Uyên và mục thư KT-03 Uyên kiểm hộ Hưng. Ba nhóm còn chờ xác nhận phần A ở KT-01, No5 trong KT-03 và đồng kiểm KT-08. Review #83 giữ ở local.

### Các lượt dừng và xử lý

- Home lần đầu nhận dấu máy chủ Vue từ runner No35 trên cổng dùng chung. Lần hai đổi cổng rồi dừng vì CLI trả rỗng tại phép đọc tổng Home, sau 25 ca đạt. Lần ba dùng [runner cục bộ](retest-pr83/run-home.cjs), chỉ đổi cổng thử, origin trên bản PHP tạm và luồng stdin/stdout MySQL sang tệp. Giữ nguyên assertion và hai bản sửa của Vinh. [Lần đầu](retest-pr83/home-first.txt) · [Lần hai](retest-pr83/home-second.txt) · [Lần ba](retest-pr83/home.txt)
- Tích hợp lần đầu qua đủ KT-06 và các ca lớn, dừng ở đối chiếu trạng thái trước/sau của TinyUp. Lần hai dừng ở phép đọc ID sau INSERT fixture Calendar. Hai log xác nhận đã dọn DB, chưa đủ chi tiết để quy chính xác từng lần dừng cho một lỗi cấp thấp. Sửa tiếp đường stdin của MySQL thành tệp riêng, giữ stdout dạng tệp, không thử lại câu ghi. [Lần đầu](retest-pr83/integrated-first.txt) · [Lần hai](retest-pr83/integrated-second.txt)