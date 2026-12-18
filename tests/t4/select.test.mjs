import test from 'node:test'
import assert from 'node:assert/strict'
import { select, parse, requireScope } from './select.mjs'

test('bảng Markdown chỉ lấy khai báo hiển thị trong từng ô', () => {
  const body = [
    'Refs #32', '', '| `Refs #35` | **Refs #36** |', '| --- | --- |',
    '| <!-- Closes #34 --> | `Refs #31` |', '| Refs | #39 |', '| **Refs #38** | x |',
  ].join('\n')
  assert.deepEqual(select({ body }), [32, 36, 38])
  assert.throws(() => requireScope({ body: '| Ví dụ |\n| --- |\n| `Refs #35` |' }, ['database/a.sql'], false))
})

test('mã, ảnh và chú thích nội dòng không tách dòng Ngoài T4', () => {
  for (const inline of ['`orders.php`', '<!-- xem -->', '![ảnh](x.png)', '<b>tệp</b>']) {
    const body = 'Ngoài T4: sửa ' + inline + ', xem Refs #35\nRefs #37'
    assert.deepEqual(select({ body }), [37])
    assert.throws(() => requireScope({ body: 'Ví dụ ' + inline + 'Ngoài T4: sửa T2' }, ['database/a.sql'], false))
  }
  assert.throws(() => requireScope({ body: 'Ngoài T4: <!-- mẫu -->' }, ['database/a.sql'], false))
})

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

test('số đầu tiêu đề vẫn bật bộ mới khi đã có issue hồi quy khác', () => {
  for (const prefix of ['32', '#32', '[32]', '[#32]', '32:', '32-']) {
    assert.deepEqual(select({ title: prefix + ' Thêm khách', body: 'Refs #35' }, [35], [35]), [32, 35])
  }
  for (const title of ['320 khách', '32.5%', '32bit', '32/100']) assert.deepEqual(select({ title }), [])
})

test('bỏ qua ví dụ, mã và bình luận Markdown nhưng giữ khai báo thật', () => {
  const body = [
    '<!-- Refs #35 -->',
    'Ví dụ: `Closes #32`',
    '~~~md',
    'Refs #33',
    '~~~',
    '```',
    'Closes #29',
    '```',
    '<!--',
    'Ngoài T4: chỉ là mẫu',
    'Refs #30',
    '-->',
    '> Refs #31',
  ].join('\n')
  assert.deepEqual(select({ body }), [])
  assert.throws(() => requireScope({ body }, ['final-api/app/model/order.php'], false))
  assert.deepEqual(select({ body: body + '\n\n- **Refs #37**\n- Closes #39' }), [37, 39])
  assert.deepEqual(select({ body: 'Closes #32 <!-- Refs #35 -->' }), [32])
})
