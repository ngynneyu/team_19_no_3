# Làm việc nhóm trên Windows và VS Code

## Nguyên tắc

- `main` là nhánh tích hợp ổn định; mỗi việc dùng `feature/...` hoặc `fix/...`.
- Theo [phân công của nhóm](PROGRESS.md), Hưng (A) phụ trách tài khoản và phân quyền, Vinh (B) phụ trách khách hàng, Uyên (C) phụ trách chăm sóc, đơn hàng, báo cáo và nhắc việc. Mỗi người triển khai và kiểm thử trọn luồng DB → PHP → Vue của mảng mình.
- Cả nhóm thống nhất schema và hợp đồng API. Hưng phụ trách auth, mail, upload avatar và header Vue. Vinh phụ trách `src/services/api.js` và trang No9. Uyên ghép SQL của ba mảng và phối hợp với Vinh ở No9, với Hưng ở Home User.
- Gán issue theo mảng chức năng. Nếu một trang có nhiều người tham gia, ghi rõ phần mỗi người phụ trách và vị trí ghép component.
- T2 có 11 issue, mỗi người được gán 3 việc riêng và 2 việc chung. Hưng bàn giao SQL tài khoản (#11), Vinh bàn giao SQL khách (#12), Uyên bàn giao SQL đơn/chăm sóc (#13) và tổng hợp ở #4. Mỗi người mở PR cho phần mình và để người review theo vòng đã chốt kiểm tra trước khi ghép.
- [Milestone T4](https://github.com/ngynneyu/team_19_no_3/milestone/2) có 12 việc chức năng và [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) do Hưng chủ trì. Xem [bảng T4](PROGRESS.md#t4--03012027).
- Nhãn `member-A`, `member-B`, `member-C` chỉ mảng phụ trách. Nhãn `ALL` là việc chung được gán cả ba người. `blocked` đi cùng quan hệ “Blocked by” để thể hiện phần đang chờ bàn giao. Có thể chuẩn bị phần độc lập song song, nghiệm thu khi các điều kiện đã đủ. Khi việc tiên quyết hoàn thành, kiểm tra lại các phụ thuộc còn lại trước khi gỡ `blocked`.
- Giữ nguyên phần chung được giảng viên phát; thay đổi cấu hình cần thống nhất, không viết lại helper.
- Chỉ đánh dấu xong khi có kết quả chạy, review và merge. Không dùng dữ liệu viết cứng thay nghiệp vụ.
- Không commit bí mật, ảnh/dữ liệu khách hàng thật, .env, log, node_modules hoặc dist.

## Duyệt bản nháp trước khi commit với trợ lý

Trợ lý chuẩn bị thay đổi và kiểm tra local, trình bày bản nháp để nhóm duyệt. Chỉ commit/push hoặc cập nhật PR sau khi người dùng đã duyệt nội dung đó. Bản sửa chưa duyệt được giữ ở working tree để xem trước.

## Clone

Sau khi owner cấp quyền cho đúng username GitHub, chọn thư mục cha phù hợp. Không clone đè lên thư mục đã có dữ liệu.

```powershell
Set-Location D:\xampp\htdocs
git clone https://github.com/ngynneyu/team_19_no_3.git
Set-Location team_19_no_3
code .
```

Repository public có thể clone khi chưa có quyền write; quyền write cần để push nhánh. Thành viên tự cấu hình tên/email Git của chính mình nếu chưa có.

## Bắt đầu một việc

Kiểm tra và xử lý các thay đổi đang làm trước khi chuyển nhánh:

```powershell
git status
git switch main
git pull --ff-only origin main
git switch -c feature/customer-search
```

## Commit và push

Ví dụ sau khi tự sửa một tài liệu:

```powershell
git add docs/design/analysis.md
git diff --cached --check
git diff --cached
git commit -m "docs: clarify customer search requirements"
git push -u origin feature/customer-search
```

Chỉ stage các tệp đã kiểm tra. Tên commit ngắn, mô tả đúng thay đổi. Khi thay frontend, chạy build; khi thay PHP, lint và kiểm thử API liên quan với database phù hợp.

## Pull Request và merge

1. Trên GitHub mở Compare & pull request của nhánh vừa push, base là `main`.
2. Gắn link issue và điền [mẫu bằng chứng trong #40](https://github.com/ngynneyu/team_19_no_3/issues/40) vào mô tả PR. Ghi SHA, môi trường, lệnh chạy, dữ liệu thử, bước thực hiện, mong đợi, thực tế, số ca đạt/tổng và ca chưa kiểm. Che thông tin riêng. Sau khi sửa, cập nhật kết quả theo SHA mới.
3. **Vinh review PR của Hưng (A), Uyên review PR của Vinh (B), Hưng review PR của Uyên (C).** Người review kiểm tra phạm vi, phân quyền, dữ liệu đầu vào và kết quả chạy. Với dữ liệu CRM, dùng tài khoản thứ hai đổi ID trong URL hoặc request để kiểm tra quyền sở hữu.
4. Tác giả sửa các vấn đề, cập nhật nhánh và yêu cầu review lại.
5. Merge khi phần thay đổi đáp ứng yêu cầu; cập nhật PROGRESS với link PR và bằng chứng kiểm tra.

Quy tắc PR hiện là quy ước của nhóm, chưa được GitHub cưỡng chế bằng branch protection. Kiểm kết quả [CRM CI](.github/workflows/ci.yml) và các ca nghiệp vụ nêu trong issue trước khi ghép.

## Lấy thay đổi mới khi đang làm nhánh

Commit hoặc cất riêng phần việc của mình trước:

```powershell
git fetch origin
git merge origin/main
```

Nếu conflict: mở Source Control trong VS Code, đọc cả hai phía và thống nhất với tác giả. Sửa nội dung đúng, bỏ marker conflict, chạy kiểm tra rồi `git add` các tệp đã xử lý và `git commit`. Nếu cần quay về trước lần merge đang dở, dùng `git merge --abort`.

Không xử lý conflict bằng cách chọn toàn bộ một phía khi chưa hiểu thay đổi. Không dùng force push, reset --hard hoặc clean để bỏ qua vấn đề.

## Cập nhật tiến độ

[Milestone T5](https://github.com/ngynneyu/team_19_no_3/milestone/3) có 7 BB và 5 NC. Vinh chủ trì [#49](https://github.com/ngynneyu/team_19_no_3/issues/49), Hưng chủ trì [#52](https://github.com/ngynneyu/team_19_no_3/issues/52). Xem [hạn và phụ thuộc](PROGRESS.md#t5--10012027) trước khi nhận bàn giao.

Người phụ trách cập nhật trạng thái chưa bắt đầu / đang làm / hoàn thành, kèm issue hoặc PR. Mục hoàn thành phải có bằng chứng kiểm tra và đã tích hợp. Chỉ làm [NC](PROGRESS.md#nc-tùy-chọn-tại-t5) khi BB cá nhân đã ghép và [#49](https://github.com/ngynneyu/team_19_no_3/issues/49) xác nhận BB chung ổn định. Không để NC chặn [#52](https://github.com/ngynneyu/team_19_no_3/issues/52).
