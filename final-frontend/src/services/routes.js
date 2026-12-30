export const ROUTE_ACCESS = Object.freeze({
  home: ['admin', 'user'],
  users: ['admin'],
  customers: ['user'],
  customer: ['user'],
  'activity-new': ['user'],
  'customers/new': ['user'],
  'customers/edit': ['user'],
  orders: ['user'],
  'orders/new': ['user'],
  'orders/edit': ['user'],
  reports: ['user'],
  profile: ['user'],
})

export function parseHashRoute(hash) {
  const [path, ...query] = hash.replace(/^#/, '').split('?')
  const route = path.trim().toLowerCase() || 'home'
  const params = new URLSearchParams(query.join('?'))
  return { route, params }
}

// Only the two Home shortcuts are presets. Never forward arbitrary hash parameters to the API.
export function reminderPreset({ route, params }) {
  const care = params.getAll('needs_care')
  if (route === 'customers' && care.length === 1 && care[0] === '1') return 'care'
  const statuses = params.getAll('payment_status[]')
  if (route === 'orders' && statuses.length === 2 && statuses.includes('1') && statuses.includes('2')) return 'debt'
  return ''
}

export function routeCustomerId({ route, params }) {
  const ids = params.getAll(route === 'activity-new' ? 'customer_id' : 'id')
  if (ids.length !== 1 || !/^[1-9]\d{0,9}$/.test(ids[0]) || Number(ids[0]) > 2147483647) return null
  return Number(ids[0])
}

export const PROTECTED_ROUTES = new Set(Object.keys(ROUTE_ACCESS))

export const ROLE_NAV_ITEMS = Object.freeze({
  admin: [
    { route: 'home', label: 'Trang chủ' },
    { route: 'users', label: 'Quản lý user' },
  ],
  user: [
    { route: 'home', label: 'Trang chủ' },
    { route: 'customers', label: 'Khách hàng' },
    { route: 'orders', label: 'Đơn hàng' },
    { route: 'reports', label: 'Báo cáo' },
    { route: 'profile', label: 'Tài khoản' },
  ],
})

export function canRoleAccessRoute(role, route) {
  const allowedRoles = ROUTE_ACCESS[route]
  if (!allowedRoles) return true
  return allowedRoles.includes(role)
}

export function wrongRoleMessageFor(route) {
  const allowedRoles = ROUTE_ACCESS[route] || []
  if (allowedRoles.includes('admin') && !allowedRoles.includes('user')) {
    return 'Vui lòng đăng nhập bằng tài khoản Admin.'
  }
  return 'Vui lòng đăng nhập bằng tài khoản User.'
}
