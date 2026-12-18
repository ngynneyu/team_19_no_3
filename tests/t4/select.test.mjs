import test from 'node:test'
import assert from 'node:assert/strict'
import { select, parse, requireScope } from './select.mjs'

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

test('tham chiếu issue và URL, tránh kéo theo phụ thuộc', () => {
  assert.deepEqual(select({ body: 'Refs #32', title: 'Chờ #35' }), [32])
  assert.deepEqual(select({ body: 'Closes https://github.com/ngynneyu/team_19_no_3/issues/39' }), [39])
  assert.deepEqual(select({ title: 'docs: mô tả phụ thuộc #35' }), [])
})

test('không âm thầm bỏ qua thay đổi ứng dụng thiếu issue', () => {
  const paths = ['final-api/app/controller/order.php']
  assert.throws(() => requireScope({}, paths, false))
  assert.throws(() => requireScope({}, ['final-frontend/orders.html'], false))
  assert.throws(() => requireScope({}, ['final-api/web/avatar.php'], false))
  requireScope({ body: 'Ngoài T4: sửa lỗi T2' }, paths, false)
  requireScope({}, ['docs/testing/t4.md'], false)
  requireScope({}, paths, true)
})

test('ngoài T4 cần lý do thật và không tự bật issue trong lý do', () => {
  const paths = ['final-frontend/src/Đơn.vue']
  for (const body of ['Ngoài T4:   ', 'Ngoài T4: \t\r\nBổ sung tài liệu'])
    assert.throws(() => requireScope({ body }, paths, false))
  const body = 'Ngoài T4: #35 chỉ là tham chiếu, xem Refs #32\r\n'
  requireScope({ body }, paths, false)
  assert.deepEqual(select({ body }), [])
  assert.deepEqual(select({ body: body + 'Refs #37' }), [37])
})

test('chọn đủ các issue triển khai chung, không lấy dòng phụ thuộc', () => {
  assert.deepEqual(select({ body: 'Refs #32 và #35, #37 & #38\nXem #39' }), [32, 35, 37, 38])
  assert.deepEqual(select({ body: 'T4\n#29 là ví dụ' }), [])
})
