import test from 'node:test'
import assert from 'node:assert/strict'
import { parseHashRoute, reminderPreset } from '../src/services/routes.js'

const preset = hash => reminderPreset(parseHashRoute(hash))

test('Xem tất cả chỉ nhận đúng preset của từng danh sách, không chuyển tiếp query tùy ý', () => {
  assert.equal(preset('#customers?needs_care=1&user_id=2&page=9'), 'care')
  assert.equal(preset('#orders?payment_status[]=1&payment_status[]=2'), 'debt')
  assert.equal(preset('#orders?payment_status%5B%5D=2&payment_status%5B%5D=1&sort=id'), 'debt')
  for (const hash of ['#customers', '#customers?due=1', '#customers?needs_care=1&needs_care=0',
    '#orders', '#orders?needs_care=1', '#orders?payment_status=1,2', '#orders?payment_status[]=1',
    '#orders?payment_status[]=1&payment_status[]=2&payment_status[]=4', '#profile?needs_care=1']) {
    assert.equal(preset(hash), '', hash)
  }
})
