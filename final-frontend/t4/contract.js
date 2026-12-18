// New routes are proposals. Update this adapter with the corresponding feature PR.
export const routes = {
  login: 'login.php',
  logout: 'logout.php',
  session: 'session.php',
  register: 'register.php',
  forgot: 'forgot_password.php',
  users: 'users.php',
  customers: 'customers.php',
  customer: 'customer.php',
  activity: 'customer_activity.php',
  orders: 'orders.php',
  order: 'order.php',
}
export const origin = (port) => 'http://127.0.0.1:' + port

export async function call(ctx, key, method = 'GET', payload = {}, status = 200, port = 8000, csrf = true) {
  const path = origin(port) + '/app/controller/' + routes[key]
  const options = { method, maxRedirects: 0, headers: { Origin: origin(5173) } }
  if (method === 'GET') {
    const query = new URLSearchParams()
    for (const [k, v] of Object.entries(payload)) {
      if (Array.isArray(v)) v.forEach((x) => query.append(k + '[]', x))
      else query.set(k, v)
    }
    options.params = query
  } else {
    if (csrf && ctx.csrf) options.headers['X-CSRF-Token'] = ctx.csrf
    if (key === 'register') options.multipart = payload
    else options.data = payload
  }
  const res = await ctx.fetch(path, options)
  const code = res.status()
  if (![status].flat().includes(code))
    throw Error(method + ' ' + routes[key] + ': HTTP ' + code + ', cần ' + status)
  let body
  try {
    body = await res.json()
  } catch {
    throw Error(routes[key] + ' cần trả JSON')
  }
  if (
    body.code !== code ||
    body.success !== code < 300 ||
    typeof body.message !== 'string' ||
    !('data' in body) ||
    !body.errors ||
    typeof body.errors !== 'object' ||
    Array.isArray(body.errors)
  )
    throw Error(routes[key] + ' sai hợp đồng JSON')
  if (code === 422 && !Object.keys(body.errors).length) throw Error('422 thiếu lỗi theo trường')
  if (code >= 400 && body.data !== null) throw Error('Phản hồi lỗi có dữ liệu')
  if (/SQLSTATE|Stack trace|SMTP_PASSWORD|password_hash|activation_token/i.test(JSON.stringify(body)))
    throw Error('Lộ thông tin nội bộ')
  ctx.csrf = res.headers()['x-csrf-token'] || body.data?.csrf_token || ctx.csrf
  return body
}
