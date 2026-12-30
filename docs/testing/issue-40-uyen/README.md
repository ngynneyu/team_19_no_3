# #40 · Máy Uyên (C) · Nghiệm thu T4

**30/12 · KT-03 Gmail thật · Uyên đã nhận đủ 2/2 thư** · [Bằng chứng và giới hạn](t4-3012.md#kt-03--gmail-ngoài) · [HTTP, SQL và dọn DB](gmail-3012.txt). Lượt dùng Mailpit được ghi riêng.

**30/12/2026 · Máy Uyên** · [Bảng tổng hợp A/B/C, review và checklist bàn giao](t4-3012.md) · [Kết quả](t4-3012.txt) · [Demo](DEMO.md). [Đối chiếu 14 mục trên `18cb892`](t4-3012.md#đối-chiếu-14-mục-trên-bản-thử). Chờ xác nhận trên SHA main cuối.

**29/12/2026 · Máy Uyên · [`acc2dcf`](https://github.com/ngynneyu/team_19_no_3/commit/acc2dcfeb149f122aaa3bd4b89c446309109e875)** · Nền [main `9cf9fe8`](https://github.com/ngynneyu/team_19_no_3/commit/9cf9fe8a9d4c32726bfda3002dbf97586de8cfa3) sau #75 và #74. [Hai phát hiện mới của Hưng](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8156058260) · [Kết quả, lệnh tái hiện và ảnh No11/J8b](no11-2912.md) · [Log ngày 29/12](no11-2912.txt). Ngày đặt ở No9/11/12/13 và cả hai đầu bộ lọc dùng `dd-mm-yyyy`. Không đổi API hoặc cấu trúc DB. [Ca 503 trên 5173, cách tái hiện và giới hạn kết luận](no11-2912.md#ca-503-trên-5173).

## Lịch sử #74 · No13

**28/12/2026 · Máy Uyên · Nhánh `fix/40-no13-review`**. [#40](https://github.com/ngynneyu/team_19_no_3/issues/40) đang mở. [PR #73](https://github.com/ngynneyu/team_19_no_3/pull/73) đã ghép vào [main `974a72fba6fb1a7ce3fbaf0f5be0edc0ca09657d`](https://github.com/ngynneyu/team_19_no_3/commit/974a72fba6fb1a7ce3fbaf0f5be0edc0ca09657d). Đây là SHA nền, chờ Hưng chốt bản nghiệm thu. [CI 5/5](https://github.com/ngynneyu/team_19_no_3/actions/runs/52218029672) chỉ áp dụng cho main. Xem SHA của bản sửa và CI riêng trong PR. Log ghi dấu chín tệp đã kiểm trước commit.

[Góp ý của Hưng](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8147308145) · [Đối chiếu cả bốn mục](RESULTS.md) · [Log 74/74 và SHA-256 tệp đã thử](review-2812.txt) · [409 khi xác nhận](preview-conflict.png) · [404 ở bước nhập](deleted-conflict.png) · [404 ở bước xác nhận](deleted-confirmed.png). Với DB cũ, xem [hướng dẫn nâng cấp 040](../../../database/README.md#no13).

[Đối soát SQL](reconcile.sql) · [Kết quả và ảnh](RESULTS.md) · [Kiểm chéo Vinh](VINH.md) · [Demo](DEMO.md) · [PR nháp và lời bàn giao](PR-DRAFT.md) · [Sổ nhóm](../../../PROGRESS.md)

**Lịch sử trước khi ghép #73 · `6475721`** · [Log 69/69 và danh sách tệp đã chạy](final-check.txt). Tách kết quả main và nháp theo bảng bên dưới. Các mốc cùng tên qua nhiều lượt chỉ tính một lần.

## Lịch sử rà soát · 27/12/2026 · `6475721`

| Mục yêu cầu | Kết quả và nơi tra |
|---|---|
| 1–3 · Phạm vi, bản chạy, tài liệu | Đã đối chiếu lại main với SHA trên, giữ riêng clone thử và nhánh nháp. Xem bảng review dưới đây |
| 4 · SQL | [DB1–4](recheck.txt) kiểm cả nạp mới và nâng cấp. [Số liệu từng chủ](RESULTS.md) |
| 5–6 · Nghiệm thu C và kiểm B | [Lượt 21:22](acceptance.txt) có 65 mốc và ảnh. [Lượt 21:28](recheck.txt) chạy lại cả 65 và thêm MAFull, MBFull, Edit-tabs. Lượt cuối thêm Edit-parallel, tổng 69 mốc. Giờ chuyển đổi trong ảnh và bảng KT-06 lấy từ lượt đầu. [Kiểm B](VINH.md) |
| 7 · Môi trường | Chạy lại lint, PHP, cài phụ thuộc, 320 ca Node và build đều đạt. [Hồi quy trên cùng SHA](regression.txt) |
| 8–9 · Hồ sơ và tự kiểm | [14 điều kiện và lời bàn giao](PR-DRAFT.md), [demo](DEMO.md), [sổ nhóm](../../../PROGRESS.md). [Hai tab No13](RESULTS.md#no13-và-hai-tab) đã sửa local sau lượt trên main, xem [kiểm lại](no13-fix.txt). Các mục chung vẫn chờ xác nhận |

## Mã việc và review

| Mã | Issue, PR và SHA ghép | Review lịch sử | Kết quả trên bản tích hợp |
|---|---|---|---|
| CV-T4-09 · C-BB-01 | [#34](https://github.com/ngynneyu/team_19_no_3/issues/34) → [#56](https://github.com/ngynneyu/team_19_no_3/pull/56) `14da964` | [Hưng APPROVED](https://github.com/ngynneyu/team_19_no_3/pull/56#pullrequestreview-6472780876) ở `97cd904` | [C, J](acceptance.txt) · thêm/xóa, đồng thời, rollback và 6 thẻ đạt |
| CV-T4-10 · C-BB-03 | [#35](https://github.com/ngynneyu/team_19_no_3/issues/35) → [#61](https://github.com/ngynneyu/team_19_no_3/pull/61) `323dce4` | [Hưng DISMISSED](https://github.com/ngynneyu/team_19_no_3/pull/61#pullrequestreview-6490538817) ở `e4d12de`, head `c52cbef` | [No12, 1–73](regression.txt) và J2 đạt, xem đối chiếu 28/12 bên dưới |
| CV-T4-11 · C-BB-04 | [#37](https://github.com/ngynneyu/team_19_no_3/issues/37) → [#64](https://github.com/ngynneyu/team_19_no_3/pull/64) `a976359` | [Hưng DISMISSED](https://github.com/ngynneyu/team_19_no_3/pull/64#pullrequestreview-6513648908) ở `8909e94`, head `141195f` | [No13, 74–132](regression.txt) và J3/J8 đạt, xem đối chiếu 28/12 bên dưới |
| CV-T4-12 · C-BB-02 | [#39](https://github.com/ngynneyu/team_19_no_3/issues/39) → [#72](https://github.com/ngynneyu/team_19_no_3/pull/72) `6475721` | [Hưng APPROVED](https://github.com/ngynneyu/team_19_no_3/pull/72#pullrequestreview-6520602765) ở `444b371` | [No11](regression.txt), [M và S](acceptance.txt) đạt, gồm BOM, ID xóa và phiên sau #70 |
| CV-T4-13 · C | [#40](https://github.com/ngynneyu/team_19_no_3/issues/40), hạn 03/01/2027 | Hưng kiểm Uyên trên SHA chốt | SQL mới, nâng cấp, hồi quy, [kiểm chéo B](VINH.md) đã chạy trên máy này |

[Góp ý của Hưng](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8147308145) ngày 28/12 ghi nhận đã rà #61/#64 và #73. Trạng thái DISMISSED thuộc lịch sử GitHub. Cả hai có thay đổi mã. #61 đã thêm khôi phục CSRF và nháp, No12/13 dùng chung trần tiền hiển thị, cắt khoảng trắng Unicode. Thông báo PHP vượt trần vẫn là câu chung. #64 đã xử lý `no-store`, lấy biên nhận sau xóa, tràn số, vai trò khi đổi phiên và ghép #66. Xem [lịch sử #61](../issue-35-no12/README.md), [#64](../issue-37-no13/README.md) và các ca 69–71, 109–116, 129–132. Review cũ không thay lượt Hưng kiểm C trên SHA cuối.

### Đầu vào A và B cho Hưng · lịch sử ngày 27/12

Đã đối chiếu lại trang GitHub lúc 21:45 +07 ngày 27/12. Khi đó issue #40 có 14 ô, chưa có bình luận và còn nhãn blocked. Ngày 28/12, Hưng đã [phản hồi trên issue](https://github.com/ngynneyu/team_19_no_3/issues/40#issuecomment-8147308145). Xem [KT-03 trên máy Uyên](integration-2812.txt) cho lượt Mailpit sau bảng lịch sử này. Đã kiểm riêng trạng thái đóng #28–39 và ghép 12 PR. API công khai hết hạn mức trong lần rà cuối, trang issue không hiển thị lại danh sách quan hệ. Danh sách [No6–9 của B và review Uyên](VINH.md) tách riêng. Bảng A dưới đây ghi lịch sử GitHub để Hưng tổng hợp. Vinh cần ghi kết quả kiểm A trên SHA cuối.

| Mã · chủ | PR và SHA ghép | Review lịch sử | Phạm vi lần này |
|---|---|---|---|
| CV-T4-01 · Hưng #28 | [#57](https://github.com/ngynneyu/team_19_no_3/pull/57) `56aa8eb` | [Vinh duyệt](https://github.com/ngynneyu/team_19_no_3/pull/57#pullrequestreview-6445440759) | Chưa kiểm thư đăng ký tại mốc 27/12 |
| CV-T4-02 · Hưng #29 | [#66](https://github.com/ngynneyu/team_19_no_3/pull/66) `8fe2aec` | [Uyên duyệt](https://github.com/ngynneyu/team_19_no_3/pull/66#pullrequestreview-6513833520) | Chưa xác nhận kích hoạt qua hộp thư thật |
| CV-T4-03 · Hưng #30 | [#58](https://github.com/ngynneyu/team_19_no_3/pull/58) `ac1ccf9` | [Uyên duyệt](https://github.com/ngynneyu/team_19_no_3/pull/58#pullrequestreview-6489666143) | Chưa kiểm giới hạn reset và lỗi thư |
| CV-T4-04 · Hưng #31 | [#70](https://github.com/ngynneyu/team_19_no_3/pull/70) `21b6074` | [Vinh duyệt](https://github.com/ngynneyu/team_19_no_3/pull/70#pullrequestreview-6519484562) | P-lock đạt. Reset và KT-03 do Hưng bàn giao |

## Các phiên bản kiểm thử

| Bản | Nhóm | Kết quả |
|---|---|---|
| Clone sạch `6475721`, mã ứng dụng và runner gốc | [PHP, Vue, SQL, trình duyệt](regression.txt) | Lint 50/50, helpers 116/116, activity 29/29, rollback 3/3, Node 320/320, build đạt. SQL 3/3, T2 5/5, No11 87/87, No12+13 132/132 |
| `6475721` + công cụ local | [NO40 chạy lại](recheck.txt), [đối soát](RESULTS.md) | DB0–4 đạt, 68/68 mốc bổ sung. Kiểm lại cả hai nhánh cũ của runner, xem [trích log](regression.txt). Không cộng lượt chạy lại |
| `6475721` + bản sửa No13 local | [Sau sửa](no13-fix.txt) · [Ảnh](order-conflict.png) | Hai tab 200/409. [NO40 69/69](final-check.txt), No12/13 132/132, T2 5/5, No11 87/87. Chưa có CI cho bản sửa |
| `974a72f` + nháp | [Kiểm lại sau review](review-2812.txt) · NO40 74/74, No12/13 132/132, No11 87/87, T2 5/5, PHP 116+29+3, lint 50/50, Node 320/320, build đạt | Hưng chốt, A/B/C kiểm lại và ghi riêng từng máy trước khi đóng |

[CRM CI #52118686439](https://github.com/ngynneyu/team_19_no_3/actions/runs/52118686439) trên `6475721` đạt 5/5 gồm PHP syntax/helpers/HTTP, Vue client/build, CRM database, integration và e2e. [Workflow](../../../.github/workflows/ci.yml) dùng [run.sh](../../../tests/ci/run.sh) với `crm_ci` trống trên 13306 cho từng suite. Mailpit nội bộ không chứng minh hai thư thật. Không gán CI này cho diff local.

## Tái hiện trên Windows

Các lệnh dưới đây dành cho #74. Lượt No11/J8b trên `9cf9fe8` dùng [hướng dẫn riêng](no11-2912.md).

Khi review, checkout đúng SHA trong mô tả PR và chạy từ bước `php -v`. Để dựng lại lượt trước commit, dùng clone sạch ở SHA nền và chép các tệp đã sửa từ nhánh PR. Log ghi dấu từng tệp để đối chiếu. Không dùng DB thật. Lượt trước sửa chỉ chạy ba phép đo chẩn đoán trên mã ứng dụng gốc, không tính vào tổng sau sửa.

PHP CLI và hai PHP API 8.6.0 với PDO, pdo_mysql, mbstring, fileinfo, openssl và session. Node 26.14.0, npm 11.21.3, Vue 3.5.47, Vite 8.4.1, Playwright 1.66.1, Chromium cửa sổ 156.0.8078.4 và headless 161.0.8219.4. MariaDB server 10.4.32, mysql client 15.1 cùng bản phân phối. Vue `http://127.0.0.1:5173/` thuộc allowlist CORS. Runner đặt `VITE_API_BASE_URL` thành `http://127.0.0.1:8000/app/controller/` khi ghép T2, cổng 18351 cho các lượt còn lại, PHP thứ hai 18352. Cùng hostname cho cookie. PHP `Asia/Ho_Chi_Minh` và DB `+07:00`.

Từ gốc bản nháp, dùng PowerShell 7.4 trở lên. Cần đầy đủ lịch sử Git để đọc SQL #4. Đoạn đầu chép đủ chín tệp mã, SQL và kiểm thử vào clone riêng. Hoặc chạy trực tiếp từ gốc worktree có nháp, bắt đầu ở `php -v`.

```powershell
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$draft=$PWD.Path
$check=Join-Path $env:TEMP ('crm-t4-'+[guid]::NewGuid())
git clone https://github.com/ngynneyu/team_19_no_3.git $check
Set-Location $check
git checkout --detach 974a72fba6fb1a7ce3fbaf0f5be0edc0ca09657d
git rev-parse HEAD
if (git status --porcelain) { throw 'Clone chưa sạch' }
foreach ($file in 'database/03_orders_activities.sql','database/migrations/040_order_edit_version.sql',
  'tests/no37.cjs','tests/no40/database.cjs','tests/no40/money.cjs',
  'final-api/app/controller/order-form.php','final-api/app/model/order.php',
  'final-frontend/src/components/OrderCreate.vue','final-frontend/src/components/OrderForm.vue') {
  Copy-Item "$draft/$file" $file
}
$hashes = Get-Content "$draft/docs/testing/issue-40-uyen/review-2812.txt" |
  Where-Object { $_ -match '^[a-f0-9]{64}  ' }
if ($hashes.Count -ne 9) { throw 'Thiếu dấu SHA-256 của bản nháp' }
foreach ($row in $hashes) {
  $digest, $file = $row -split '  ', 2
  if ((Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash -ne $digest) {
    throw "Tệp khác bản đã kiểm, kể cả dấu xuống dòng: $file"
  }
}
php -v
php -m
node -v
npm -v
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$files=git ls-files -- 'final-api/*.php' 'tests/php/*.php'
if (!$files) { throw 'Thiếu tệp PHP' }
foreach ($f in $files) { php -l $f }
foreach ($t in 'helpers','customer_activity','customer_activity_model') { php "tests/php/$t.php" }
Push-Location final-frontend
try {
  npm ci
  node --test --test-forbid-only "tests/**/*.test.js"
  npm run build
} finally { Pop-Location }
npm ci --prefix tests
npm --prefix tests exec -- playwright install chromium
```

Trong PowerShell mới, tại gốc clone có công cụ, dùng thư mục MariaDB chứa `mysql_install_db.exe`, `mysqld.exe` và `mysql.exe` hỗ trợ `--abort-source-on-error`. Có thể đặt `MARIADB_BIN` theo máy. Nếu dùng Chromium cửa sổ khác, đặt `PW_EXECUTABLE_PATH` tới tệp thực. T2 cần cả Chromium headless của Playwright. Nếu MariaDB không nằm trong PATH, đặt `$env:MARIADB_BIN` thành thư mục bin trước khối lệnh sau, ví dụ `$env:MARIADB_BIN='D:/xampp/mysql/bin'`. Trên máy Uyên dùng bộ cửa sổ đã có và headless do Playwright quản lý.

```powershell
$ErrorActionPreference='Stop'
if (!$env:MARIADB_BIN) { $env:MARIADB_BIN=Split-Path (Get-Command mysql_install_db.exe).Source }
foreach ($bin in 'mysql_install_db.exe','mysqld.exe','mysql.exe') {
  if (!(Test-Path (Join-Path $env:MARIADB_BIN $bin))) { throw "Thiếu $bin" }
}
foreach ($suite in 40,37,39) {
  if (Get-NetTCPConnection -State Listen | Where-Object LocalPort -in 33355,5173,8000,18351,18352) {
    throw 'Cổng thử đang bận'
  }
  Remove-Item Env:NO39,Env:NO39_T2,Env:NO35_IPV4,Env:NO37,Env:NO40 -ErrorAction SilentlyContinue
  if ($suite -eq 39) {
    $env:NO39='1'
    $env:NO39_T2='1'
  } elseif ($suite -eq 37) {
    $env:NO35_IPV4='1'
    $env:NO37='1'
  } else {
    $env:NO40='1'
    $env:NO40_SHOTS=Join-Path $env:TEMP ('t4-shots-'+[guid]::NewGuid())
  }
  node tests/no35.cjs
  if ($LASTEXITCODE) { throw "Lỗi lượt $suite" }
}
```

NO39 kết thúc sớm, vì vậy chạy riêng NO37. NO40 ghi ảnh khi đặt `NO40_SHOTS`, ẩn liên hệ thử lúc chụp sau khi đã kiểm DOM. NO40 gọi [database](../../../tests/no40/database.cjs), [bộ chạy](../../../tests/no40/index.cjs), [tiền](../../../tests/no40/money.cjs), [phiên và khách](../../../tests/no40/access.cjs), [chăm sóc](../../../tests/no40/care.cjs) và [luồng xuyên suốt](../../../tests/no40/journey.cjs). Chỉ chạy CLI. Mỗi lượt tạo datadir ngẫu nhiên trên loopback và bản API tạm. So CLI với cả hai PHP về datadir, DB, cổng và FK trước ghi hoặc đăng nhập. NO40 xóa fixture theo ID riêng, kiểm FK và mốc 1/4/48/96/48. Runner dừng các tiến trình đã tạo, dọn instance, phiên và build tạm trong `finally`. Ảnh mới ghi vào thư mục tạm. Bộ ảnh chọn lọc đã được đưa vào hồ sơ. Nếu lỗi, xem mốc cuối, khắc phục rồi chạy lại từ DB mới. Không tắt FK hay dùng lại DB lỗi.
