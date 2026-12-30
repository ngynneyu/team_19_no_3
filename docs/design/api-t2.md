# Hợp đồng API T2 và lớp gọi từ Vue

Bàn giao phần Vue của CH-04 trong [CV-T2-03](https://github.com/ngynneyu/team_19_no_3/issues/5). Vinh phụ trách `api.js`. Hưng và Uyên cần xác nhận đường dẫn, tham số, kiểu dữ liệu và ví dụ trước khi tích hợp các controller.

## Endpoint đề xuất

Các đường dẫn dưới đây tính từ địa chỉ gốc API, mặc định là `http://localhost:8000/app/controller/` khi Vue chạy tại `http://localhost:5173`.

| Chức năng | Phương thức và endpoint | Quyền | Đầu vào | `data` khi HTTP 200 |
| --- | --- | --- | --- | --- |
| Đăng nhập No1 | `POST login.php` | Khách | JSON `{ identifier, password }`. Định danh là email hoặc login ID, tối thiểu 4 ký tự. Mật khẩu tối thiểu 6 ký tự. | Thông tin tài khoản cho Home và header, cùng cấu trúc với phiên hiện tại |
| Phiên hiện tại No1 | `GET session.php` | Admin hoặc User có phiên hợp lệ | Cookie phiên | Admin có `role: "admin"`, `login_id`, `last_login`, `session_marker`. User có `role: "user"`, `name`, `avatar_url` dạng chuỗi hoặc `null`, `last_login`, `session_marker`. Giờ hiển thị theo dạng `Y-m-d H:i`. |
| Nhắc việc Home No1 (T5) | `GET reminders.php` | User đang hoạt động. HTTP 403 khi thiếu phiên hoặc sai vai trò. | Cookie phiên. Không nhận bộ lọc hay ID chủ. | `{ today, server_time, due_count, overdue_count, debt_count, debt, customers, orders, session_marker }` theo giờ Việt Nam. Tổng tính trên toàn bộ tập của User. Mỗi bảng tối đa 10 dòng theo hẹn hoặc ngày đặt tăng dần rồi ID tăng dần. Tiền là chuỗi số nguyên đồng. [Ví dụ HTTP](../testing/issue-48-home/http.json) |
| Đăng xuất No1 | `POST logout.php` | Admin hoặc User có phiên hợp lệ | Cookie phiên. Gửi `X-CSRF-Token` nếu backend yêu cầu. | `null` sau khi PHP hủy phiên |
| Danh sách và tìm khách No6 | `GET customers.php` | User đang hoạt động. Thiếu phiên hợp lệ hoặc sai vai trò trả 403. | `q` tùy chọn, tìm gần đúng theo mã, tên, email hoặc số điện thoại. Từ khóa trống lấy danh sách của user. | `{ items, total }`. Sắp ID giảm dần. Mỗi dòng có `id`, `code`, `name`, `customer_type`, `email`, `phone`. |
| Danh sách và tìm đơn No11 (cập nhật T4) | `GET orders.php` | User đang hoạt động. Thiếu phiên hoặc sai vai trò trả 403. | `customer`, `product`, `payment_status[]`, `order_date_from`, `order_date_to`, `page`, `per_page` (10 hoặc 20). Bỏ qua bộ lọc trống, kết hợp các nhóm bằng AND. | `{ items, total, page, per_page, totals, session_marker }`. Sắp ngày đơn giảm dần rồi ID giảm dần. Mỗi dòng có `id`, `order_code`, `customer_id`, `customer_code`, `customer_name`, `order_date`, `product_name`, `quantity`, `unit_price`, `total_amount`, `payment_status`, `paid_amount`. |
| Xóa đơn No11 (T4) | `DELETE orders.php` | User đang hoạt động, kiểm tra chủ sở hữu theo phiên | Header `X-CSRF-Token`. Vue gửi JSON `{ id, session_marker }` với mã phiên của danh sách đang hiển thị. | `null` sau khi xóa. Sai CSRF trả 403 `invalid_csrf`. CSRF hợp lệ nhưng mã phiên khác trả 409 `session_changed`. |

Từ khóa là chuỗi UTF-8, tối đa 100 ký tự mỗi ô theo giới hạn của [helper tìm kiếm](../../final-api/app/controller/common.php). `total` là số dòng khớp trong phạm vi user hiện tại. Số điện thoại là chuỗi để giữ số 0 đầu; email và số điện thoại thiếu có thể là `null`. Các trường tiền trong danh sách đơn dùng chuỗi số nguyên đồng để giữ độ chính xác. Xem [hợp đồng No11](../testing/issue-39-no11/README.md#hợp-đồng-http) để đối chiếu bộ lọc, phân trang, tổng tiền và mã phiên.

No7 và No8 loại khoảng trắng và ký tự BOM (`U+FEFF`) ở hai đầu tên khách trước khi kiểm tra độ dài. Tên rỗng sau bước này trả HTTP 422 với `errors.name`. Nếu tên trong dữ liệu cũ chỉ có khoảng trắng hoặc BOM, No11 dùng `customer_code` làm nhãn liên kết No9 và trong hộp xác nhận xóa. API vẫn trả `customer_name` dạng chuỗi và liên kết vẫn dùng `customer_id`.

No12 và No13 loại khoảng trắng, ký tự NUL và BOM ở hai đầu `product_name` trước khi kiểm tra giới hạn 200 ký tự. Tên rỗng trả HTTP 422 với `errors.product_name`. Với đơn cũ có tên sản phẩm là chuỗi trống sau khi cắt khoảng trắng và BOM, No11 hiển thị “Chưa có tên sản phẩm”. Dữ liệu gốc, liên kết sửa, số dòng và các tổng giữ nguyên. Thiếu trường hoặc sai kiểu vẫn là phản hồi không hợp lệ.

No6 và No11 dùng [cùng quy tắc kiểm tra ID xóa](../../final-api/app/controller/delete-input.php). `id` trong JSON nhận số nguyên 1–2147483647 hoặc chuỗi thập phân tương ứng, không nhận dấu, khoảng trắng hay số 0 ở đầu. ID sai định dạng trả 422 với `errors.id` theo từng màn hình. ID hợp lệ nhưng không tồn tại hoặc khác chủ trả 404.

PHP kiểm tra vai trò và trạng thái, lấy chủ dữ liệu từ phiên và áp dụng quyền cho cả đơn lẫn khách trong phép nối. Các phương thức T2 chỉ gửi những trường đã khai báo. Vai trò trả về dùng để điều hướng giao diện. Kiểm tra quyền truy cập vẫn diễn ra tại PHP.

Đối chiếu phạm vi với [đăng nhập và phiên](https://github.com/ngynneyu/team_19_no_3/issues/6), [đăng xuất](https://github.com/ngynneyu/team_19_no_3/issues/7), [tìm khách](https://github.com/ngynneyu/team_19_no_3/issues/8) và [tìm đơn](https://github.com/ngynneyu/team_19_no_3/issues/9).

## Phản hồi và xử lý lỗi

[Helper JSON hiện có](../../final-api/app/common/api.php) trả `success`, `code`, `message`, `data`, `errors`. Các ví dụ dưới đây dùng dữ liệu minh họa.

| Tình huống | HTTP | Ví dụ phản hồi |
| --- | --- | --- |
| Đăng nhập hoặc đọc phiên User thành công | 200 | `{"success":true,"code":200,"message":"OK","data":{"role":"user","name":"User mẫu","avatar_url":null,"last_login":"2026-12-12 09:30","session_marker":"0123456789abcdef0123456789abcdef"},"errors":{}}` |
| Đăng xuất thành công | 200 | `{"success":true,"code":200,"message":"Đã đăng xuất.","data":null,"errors":{}}` |
| Tìm khách có kết quả | 200 | `{"success":true,"code":200,"message":"OK","data":{"items":[{"id":1,"code":"KH01","name":"Khách mẫu","customer_type":1,"email":null,"phone":null}],"total":1},"errors":{}}` |
| Tìm đơn có kết quả | 200 | `{"success":true,"code":200,"message":"OK","data":{"items":[{"id":3,"order_code":"DH03","customer_id":1,"customer_code":"KH01","customer_name":"Khách mẫu","order_date":"2026-12-10","product_name":"Cà phê","quantity":2,"unit_price":"50000","total_amount":"100000","payment_status":1,"paid_amount":"0"}],"total":1,"page":1,"per_page":10,"totals":{"revenue":"100000","paid":"0","outstanding":"100000"},"session_marker":"0123456789abcdef0123456789abcdef"},"errors":{}}` |
| Tìm đơn rỗng | 200 | `{"success":true,"code":200,"message":"OK","data":{"items":[],"total":0,"page":1,"per_page":10,"totals":{"revenue":"0","paid":"0","outstanding":"0"},"session_marker":"0123456789abcdef0123456789abcdef"},"errors":{}}` |
| Tìm khách rỗng | 200 | `{"success":true,"code":200,"message":"OK","data":{"items":[],"total":0},"errors":{}}` |
| `POST login.php` sai thông tin đăng nhập | 401 | `{"success":false,"code":401,"message":"Tài khoản hoặc mật khẩu không đúng.","data":null,"errors":{}}` |
| `POST login.php` đúng mật khẩu, User chưa kích hoạt (`status = 0`) | 403 đề xuất | `{"success":false,"code":403,"message":"Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email.","data":null,"errors":{}}` |
| `POST login.php` đúng mật khẩu, User bị khóa (`status = 2`) | 403 đề xuất | `{"success":false,"code":403,"message":"Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.","data":null,"errors":{}}` |
| `GET session.php` thiếu hoặc hết phiên | 401 | `{"success":false,"code":401,"message":"Vui lòng đăng nhập lại.","data":null,"errors":{}}` |
| No6/No11 thiếu phiên hợp lệ, gồm hết hạn hoặc đã logout | 403 | `{"success":false,"code":403,"message":"Vui lòng đăng nhập lại.","data":null,"errors":{"reason":"session_required"}}` |
| No6/No11 có phiên Admin, sai vai trò | 403 | `{"success":false,"code":403,"message":"Vui lòng đăng nhập bằng tài khoản User.","data":null,"errors":{"reason":"wrong_role"}}` |
| Lỗi kiểm tra dữ liệu | 422 | `{"success":false,"code":422,"message":"Vui lòng kiểm tra dữ liệu.","data":null,"errors":{"identifier":"Nhập ít nhất 4 ký tự."}}` |
| Lỗi máy chủ | 500 | `{"success":false,"code":500,"message":"Máy chủ gặp lỗi.","data":null,"errors":{}}` |

Form No1 hiển thị `error.message` tại chỗ cho sai thông tin đăng nhập, chưa kích hoạt hoặc bị khóa. PHP chỉ xét trạng thái User sau khi xác thực đúng mật khẩu, theo [đặc tả No1](../requirements/No3_quan_ly_khach_hang_crm.md#L201-L207). Sai mật khẩu luôn dùng thông báo chung. Đề xuất Hưng xác nhận HTTP 403 cho hai trạng thái tài khoản vì mật khẩu đã đúng nhưng tài khoản chưa được cấp phiên.

`session_marker` là chuỗi công khai gồm 32 ký tự hex, ổn định trong phiên Admin hoặc User và tạo mới sau mỗi lần đăng nhập. Vue so sánh mã này khi kiểm tra phiên để loại bỏ dữ liệu của phiên cũ kể cả khi hai tài khoản trùng thông tin hiển thị. Mã độc lập với cookie và CSRF. PHP chỉ xác thực và phân quyền theo phiên trên máy chủ.

Ở No11, Vue kiểm tra định dạng `session_marker` của cả `GET session.php` và `GET orders.php`. Sau khi nhận trang đơn hợp lệ có mã phiên khớp với giao diện, Vue gọi thêm `GET session.php` trước khi hiển thị. Nếu phiên đã đổi trong lúc chờ phản hồi, Vue bỏ trang cũ và tải trang 1 của chủ mới với bộ lọc trống. Nếu không xác minh được, ẩn thông tin tài khoản và bảng cho tới khi thử lại. Nếu mã thiếu hoặc sai định dạng, Vue ẩn danh sách và cho phép thử lại thủ công. Nếu hai mã hợp lệ nhưng khác nhau, Vue bỏ kết quả, tự xác minh lại phiên một lần rồi tải trang 1. Nếu vẫn lệch, Vue ẩn cả thông tin tài khoản và danh sách, hiện “Thử lại” và dừng tự động gọi API.

Với No11, GET trả HTTP 403 và JSON đúng cấu trúc sẽ đưa về đăng nhập kể cả khi `code` khác 403. HTML 403 hoặc lỗi mạng cho phép thử lại. Nếu không lấy được mã từ `GET csrf.php` hoặc DELETE trả `invalid_csrf`, Vue ẩn bảng và kiểm tra phiên. Vue không gửi DELETE nếu mã thiếu, rỗng hoặc chỉ gồm khoảng trắng. Chỉ khôi phục bộ lọc và yêu cầu xác nhận lại khi vẫn là phiên cũ. Đổi phiên thì tải trang 1 với bộ lọc trống. Không tự gửi lại DELETE.

Nếu đọc danh sách thất bại, Vue ẩn thông tin tài khoản, bộ lọc và thông báo xóa trong lúc xác minh lại phiên. Nếu mất kết nối khi kiểm tra phiên sau GET, Vue giữ truy vấn cho tới khi xác minh được phiên. Nếu cả GET danh sách và lần kiểm tra phiên sau đó cùng mất kết nối, chỉ cần bấm “Thử lại” một lần khi có mạng. Vue xác minh phiên trước. Nếu vẫn cùng phiên, Vue tải lại đúng trang một lần với bộ lọc đã áp dụng, kể cả khi có bộ lọc nháp. Nếu phiên đổi, Vue bỏ truy vấn và thông báo cũ rồi mở trang 1 với bộ lọc trống. Không tự lặp GET khi lỗi tiếp diễn và không gửi lại DELETE.

Vue xóa email hoặc Login ID và mật khẩu sau khi đăng nhập thành công và khi chuyển về màn hình đăng nhập do hết phiên hoặc sai vai trò. Nếu No11 phát hiện phiên Admin khi quay lại tab, chỉ tab đó trở về màn hình đăng nhập. Phiên Admin trên máy chủ vẫn còn.

HTTP 401 từ `GET session.php` đưa về màn hình đăng nhập. Với No6 và No11, cả hai trường hợp thiếu phiên hợp lệ và sai vai trò đều trả HTTP 403 và đưa về màn hình đăng nhập, theo [đặc tả No6](../requirements/No3_quan_ly_khach_hang_crm.md#L600) và [đặc tả No11](../requirements/No3_quan_ly_khach_hang_crm.md#L1055).

Đề xuất để Hưng và Uyên xác nhận khi review là dùng `errors.reason` với hai giá trị trong bảng. PHP có thể truyền giá trị này qua `ApiException` hiện có. Vue chọn thông báo từ `error.errors.reason`, còn quyết định điều hướng dựa vào `error.status === 403` của hai API này. Nếu thiếu lý do hoặc gặp giá trị chưa biết, Vue vẫn đưa về đăng nhập với thông báo chung.

HTTP 422 cho phép gắn `error.errors[tên_trường]` vào ô tương ứng. Lỗi 5xx hiển thị thông báo chung. Lỗi kết nối, CORS hoặc đọc nội dung bị gián đoạn có `kind: 'network'`. `status` là `null` nếu chưa nhận header, hoặc là mã HTTP đã nhận nếu mất kết nối khi đọc nội dung. Phản hồi đọc được nhưng sai cú pháp hoặc cấu trúc JSON có `kind: 'invalid-response'` và giữ mã HTTP. `ApiError.cause` giữ lỗi gốc nếu có, còn thao tác hủy request truyền lại lỗi hủy gốc.

Khi thành công, client trả cấu trúc JSON kèm `status` của HTTP. Khi thất bại, `ApiError` giữ `status`, `code`, `message`, `data` và `errors`. HTTP 204 có `data: null` và không cần đọc JSON.

## Cấu hình và ví dụ từ Vue

Chạy Vue và PHP cùng hostname. Mặc định client dùng hostname của trang Vue với cổng PHP `8000`. Khi PHP chạy dưới XAMPP, đặt địa chỉ gốc trước khi khởi động Vite hoặc build. Có thể đặt biến này trong `final-frontend/.env.local` hoặc trong shell.

```powershell
$env:VITE_API_BASE_URL = 'http://localhost/team_19_no_3/final-api/app/controller/'
npm.cmd run dev
```

Client tự gửi cookie với `credentials: 'include'`. Client gửi JSON với `Content-Type: application/json` và mã hóa tham số GET bằng `URLSearchParams`. Khi Hưng bàn giao cơ chế CSRF, truyền token theo cơ chế đó vào tùy chọn `csrfToken`. Giữ mật khẩu, cookie và token ngoài ảnh, log và dữ liệu bàn giao.

```js
import { ApiError, api } from './services/api.js'

// GET tìm khách. Kết quả rỗng có items = [] và total = 0.
const { data } = await api.searchCustomers({ q: 'Nguyễn An & Cà phê+' })

// GET tìm đơn.
const orders = await api.searchOrders({ customer: 'KH01', product: 'Cà phê' })

// POST JSON từ form đăng nhập. Form hiển thị message cùng lỗi từng trường nếu có.
async function submitLogin(identifier, password) {
  try {
    const { data: account } = await api.login({ identifier, password })
    return { account }
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    return { status: error.status, message: error.message, fieldErrors: error.errors }
  }
}

// GET phiên trên Home hoặc header. goToLogin(message) điều hướng và hiển thị lời nhắc.
async function loadCurrentSession(goToLogin) {
  try {
    const { data: account } = await api.getSession()
    return account
  } catch (error) {
    if (!(error instanceof ApiError) || error.kind !== 'http' || error.status !== 401) {
      throw error
    }
    goToLogin(error.message)
    return null
  }
}
```

`api.getSession()` dùng khi tải Home hoặc header. `api.logout()` gọi PHP hủy phiên trước khi Vue xóa trạng thái đăng nhập. Sau đăng xuất, tải lại trang hoặc gọi lại API bảo vệ phải báo thiếu phiên.

Ví dụ xử lý HTTP 403 từ cả màn hình No6 và No11. Màn hình truyền hàm điều hướng `goToLogin(message)` để hiển thị lời nhắc ở trang đăng nhập.

```js
async function loadCrmList(search, goToLogin) {
  try {
    return (await search()).data
  } catch (error) {
    if (!(error instanceof ApiError) || error.kind !== 'http' || error.status !== 403) {
      throw error
    }
    const message = error.errors.reason === 'wrong_role'
      ? 'Vui lòng đăng nhập bằng tài khoản User.'
      : 'Vui lòng đăng nhập lại.'
    goToLogin(message)
    return null
  }
}
// No6: loadCrmList(() => api.searchCustomers({ q }), goToLogin)
// No11: loadCrmList(() => api.searchOrders({ customer, product }), goToLogin)
```

## Cách nghiệm thu

Từ `final-frontend`, dùng Node 26.14.0 và chạy:

```powershell
npm.cmd ci
node --test tests/api.test.js
npm.cmd run build
npm.cmd run dev
```

Chạy PHP theo [README](../../README.md#53-backend-và-database), với PDO kết nối được `final_course`. Mở [trang kiểm tra ở cổng 5173](http://localhost:5173/tests/api-browser.html). Trang chạy Vue và dùng chính `api.js` để gửi OPTIONS, GET và POST tới `announcement.php`. Các request chỉ kiểm tra CORS và lỗi đầu vào, không ghi dữ liệu.

### Kết quả ngày 12/12/2026

| Kiểm tra | Kết quả |
| --- | --- |
| Cài và build từ bản sao sạch | Node 26.14.0, npm 11.21.3. `npm.cmd ci` cài 36 gói. `npm.cmd run build` thành công. |
| `node --test tests/api.test.js` | 20/20 đạt sau khi bổ sung hợp đồng No1. Phản hồi giả lập xác nhận mã HTTP và thông báo của ba lỗi đăng nhập và ca thiếu phiên. Bốn ca No6/No11 giữ HTTP 403 và lý do. Ca ngắt kết nối dùng HTTP server cục bộ gửi header 200 và một phần JSON trước khi đóng socket. Các ca lỗi mạng trước header, HTML, JSON sai cấu trúc và hủy request vẫn đạt. |
| Ví dụ xử lý lỗi No1 | Ba lỗi từ `POST login.php` trả thông báo về form. HTTP 401 từ `GET session.php` gọi hàm điều hướng về đăng nhập, theo kiểm tra với phản hồi giả lập. |
| Ví dụ điều hướng khi HTTP 403 | Đã chạy ví dụ với phản hồi giả lập cho cả No6 và No11. Thiếu phiên và sai vai trò hiển thị thông báo tương ứng. Khi thiếu lý do, ví dụ vẫn gọi hàm điều hướng với lời nhắc đăng nhập chung. |
| Vue qua Chromium đến PHP thật | Vòng nghiệm thu trước dùng Vite trên `127.0.0.1:5173`, Apache 2.4.58 và PHP 8.6.0 trên `127.0.0.1:8000`. OPTIONS trả 204, GET trả 422 tại trường `id`, POST JSON trả 422 tại trường `title`. CORS cho phép origin của Vue, gửi credentials và dùng header JSON. |
| Phiên và dữ liệu CRM thật | Cần kiểm tra cùng các controller và dữ liệu mẫu của T2 khi tích hợp. |

Khi tích hợp No1, kiểm tra thông báo trên form khi sai thông tin, khi mật khẩu đúng nhưng User chưa kích hoạt hoặc bị khóa, và điều hướng khi đọc phiên đã hết hạn. Hưng xác nhận mã HTTP cho hai trạng thái tài khoản trước khi triển khai.

Khi tích hợp No6 và No11, gọi API sau logout, sau khi phiên hết hạn và bằng phiên Admin. Kiểm tra HTTP 403, `errors.reason`, thông báo và điều hướng về đăng nhập trong từng ca. Với hai User thật, đối chiếu danh sách có dữ liệu và rỗng với SQL mẫu, nhất là từ khóa trùng giữa hai User. Hưng và Uyên xác nhận cách dùng `errors.reason` và các ví dụ trong tài liệu này trước khi triển khai controller. Uyên review PR trước khi ghép `main`.

## Sử dụng helper phiên và phân quyền trong controller (`#8`, `#9`)

Tệp dùng chung `final-api/app/common/session.php` cung cấp các hàm kiểm tra phiên và vai trò thống nhất (còn `final-api/app/model/auth.php` là lớp truy vấn DB cho đăng nhập):

- `require_session_auth(db())`: dùng cho `GET session.php`; trả thông tin phiên hiện tại hoặc ném `ApiException(401, 'Vui lòng đăng nhập lại.')`.
- `require_user_auth(db())`: dùng ở đầu các controller của User (`customers.php` ở `#8`, `orders.php` ở `#9`). Tự động đọc lại `users.status` từ DB mỗi request và lấy `id` trực tiếp từ `$_SESSION['user']`.
  - Thiếu phiên hoặc tài khoản không còn hoạt động (`status !== 1`): ném `ApiException(403, 'Vui lòng đăng nhập lại.', ['reason' => 'session_required'])`.
  - Đang dùng phiên Admin gọi vào API của User: ném `ApiException(403, 'Vui lòng đăng nhập bằng tài khoản User.', ['reason' => 'wrong_role'])`.

```php
<?php
declare(strict_types=1);

require_once __DIR__ . '/../common/api.php';
require_once __DIR__ . '/../common/db.php';
require_once __DIR__ . '/../common/session.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    api_init();
    require_method(['GET']);
    $auth = require_user_auth(db());
    $userId = (int) $auth['id'];
    // Truyền $userId vào model để lọc dữ liệu thuộc về user hiện tại.
}
```
