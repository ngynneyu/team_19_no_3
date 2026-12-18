import test from 'node:test'
import assert from 'node:assert/strict'
import { select, parse } from './select.mjs'

test('PR hạ tầng và liên kết tham khảo không bật nghiệp vụ', () => {
  assert.deepEqual(select({ body: 'Xem #28, #39 và CV-T4-01', head: { ref: 'ci/crm-integration-e2e' } }), [])
})
test('ghép các issue, giữ hồi quy và ánh xạ CV khác thứ tự GitHub', () => {
  assert.deepEqual(
    select(
      { title: '[CV-T4-09] lịch sử', body: 'Closes #35, #37\nFixes #32', head: { ref: 'feature/39-orders' } },
      [28, 35],
    ),
    [28, 32, 34, 35, 37, 39],
  )
})
test('không bỏ test sau merge, không nhận số sai hoặc chọn trùng', () => {
  assert.throws(() => select({}, [32], [32, 33]))
  assert.throws(() => parse('40'))
  assert.throws(() => parse('32\n32'))
  assert.deepEqual(parse('# T4\n28\n39'), [28, 39])
})
