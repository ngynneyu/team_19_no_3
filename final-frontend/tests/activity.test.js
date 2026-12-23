import test from 'node:test'
import assert from 'node:assert/strict'
import { parseHashRoute, activityCustomerId, canRoleAccessRoute } from '../src/services/routes.js'
import { sqlTime, validateActivity } from '../src/services/activity.js'

test('No9 giữ ID qua route thêm và quay lại, chỉ dành cho User', () => {
  for (const hash of ['#customer?id=25', '#activity-new?customer_id=25&user_id=1']) {
    const parsed = parseHashRoute(hash)
    assert.equal(activityCustomerId(parsed), 25)
    assert.equal(canRoleAccessRoute('admin', parsed.route), false)
    assert.equal(canRoleAccessRoute('user', parsed.route), true)
  }
  for (const id of ['', '0', '2.5', '3x', '2147483648', '2&id=3']) {
    assert.equal(activityCustomerId(parseHashRoute('#customer?id=' + id)), null)
  }
})

test('datetime-local giữ giờ Việt Nam, cả khi trình duyệt bỏ giây', () => {
  assert.equal(sqlTime('2025-02-01T10:00'), '2025-02-01 10:00:00')
  assert.equal(sqlTime('2025-02-01T10:00:09'), '2025-02-01 10:00:09')
  assert.equal(sqlTime(''), null)
})

test('No9 để PHP kiểm tra giờ trong khoảng trễ của GET cuối khi cả hai GET đều chậm', () => {
  const serverTime = '2025-02-01 23:59:30'
  // The second GET took 30s and the user submitted 5s after delivery.
  const check = activity_at => validateActivity({
    activity_type: 1, content: 'Gọi lại', activity_at,
  }, serverTime, 35000)
  assert.deepEqual(check('2025-02-01 23:59:59'), {})
  assert.deepEqual(check('2025-02-02 00:00:05'), {})
  assert.deepEqual(Object.keys(check('2025-02-02 00:00:06')), ['activity_at'])
})

test('No9 chỉ chấp nhận hình thức là số nguyên từ 1 đến 5', () => {
  const input = { activity_at: '2025-02-01 10:00:00', content: 'Gọi lại' }
  for (const activity_type of [1, 2, 3, 4, 5]) {
    assert.deepEqual(validateActivity({ ...input, activity_type }, input.activity_at), {})
  }
  for (const activity_type of ['1', '1e0', true, null, [1], 1.5, 0, 6]) {
    assert.deepEqual(Object.keys(validateActivity({ ...input, activity_type }, input.activity_at)), ['activity_type'])
  }
})

test('No9 đếm Unicode và kiểm tra hẹn theo giây', () => {
  const now = '2025-02-01 10:00:00'
  const input = { activity_type: 5, activity_at: now, content: '𠮷'.repeat(1000) }
  const check = (patch) => Object.keys(validateActivity({ ...input, ...patch }, now))
  assert.deepEqual(check({ next_contact_at: '2025-02-01 10:00:01' }), [])
  assert.deepEqual(check({ next_contact_at: now }), ['next_contact_at'])
  assert.deepEqual(check({ content: input.content + 'a' }), ['content'])
  assert.deepEqual(check({ content: '  \n ' }), ['content'])
  assert.deepEqual(check({ content: '\uFEFF' }), ['content'])
  assert.deepEqual(check({ content: '\u0085\uFEFF \u3000' }), ['content'])
  assert.deepEqual(check({ content: '\uFEFFĐ\u0085' }), [])
  assert.deepEqual(check({ activity_at: '2025-02-01 10:00:01' }), ['activity_at'])
  assert.deepEqual(check({ activity_type: 6 }), ['activity_type'])
})
