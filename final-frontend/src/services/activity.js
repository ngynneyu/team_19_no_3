export const activityTypes = ['Gọi điện', 'Gặp mặt', 'Nhắn tin', 'Email', 'Khác']

// datetime-local has no offset and omits seconds when they are zero.
export function sqlTime(value) {
  if (!value) return null
  return value.replace('T', ' ') + (value.length === 16 ? ':00' : '')
}

export function validateActivity(data, serverTime, elapsedMs = 0) {
  // PHP sampled server_time at some point during the last GET, to whole seconds.
  // Reject only times beyond the upper bound. PHP checks the exact time on POST.
  const stamp = Date.parse(serverTime.replace(' ', 'T') + 'Z')
  const latest = new Date(stamp + Math.ceil(elapsedMs / 1000) * 1000)
    .toISOString().slice(0, 19).replace('T', ' ')
  const errors = {}
  if (!Number.isInteger(data.activity_type) || !activityTypes[data.activity_type - 1]) {
    errors.activity_type = 'Hãy chọn hình thức.'
  }
  if (!data.activity_at) errors.activity_at = 'Hãy nhập thời gian.'
  else if (data.activity_at > latest) errors.activity_at = 'Thời gian chăm sóc không được ở tương lai.'
  if (!/[^\p{White_Space}\uFEFF]/u.test(data.content)) errors.content = 'Hãy nhập nội dung.'
  else if (Array.from(data.content).length > 1000) errors.content = 'Không nhập quá 1000 ký tự.'
  if (data.next_contact_at && data.activity_at && data.next_contact_at <= data.activity_at) {
    errors.next_contact_at = 'Ngày hẹn phải sau thời gian chăm sóc.'
  }
  return errors
}
