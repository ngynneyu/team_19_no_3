export const ROUTE_ACCESS = Object.freeze({
  home: ['admin', 'user'],
  users: ['admin'],
  customers: ['user'],
  'customers/new': ['user'],
  orders: ['user'],
  'orders/new': ['user'],
  reports: ['user'],
  profile: ['user'],
})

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
