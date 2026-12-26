export const paymentStatusLabels = Object.freeze({
  1: 'Chưa thanh toán',
  2: 'Thanh toán một phần',
  3: 'Đã thanh toán',
  4: 'Đã hủy',
})

// HTML error pages and interrupted response bodies can still carry an HTTP status.
export function orderErrorStatus(error) {
  return error.kind === 'http' && error.code === error.status ? error.status : null
}
