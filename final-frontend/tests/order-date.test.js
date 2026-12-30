import test from 'node:test'
import assert from 'node:assert/strict'
import { formatOrderDate, parseOrderDate } from '../src/services/order.js'

test('Ngày đặt hiển thị ngày trước, gửi ISO và giữ ngày nhuận', () => {
  for (const [iso, text] of [['2024-02-29', '29-02-2024'], ['2026-12-03', '03-12-2026'], ['', '']]) {
    assert.equal(formatOrderDate(iso), text)
    assert.equal(parseOrderDate(text), iso)
  }
})

test('Ngày đặt sai không trở thành bộ lọc rỗng', () => {
  for (const text of ['2026-01-02', '2-1-2026', '02/01/2026', '29-02-2025', '31-04-2026', '01-13-2026']) {
    assert.equal(parseOrderDate(text), null)
  }
})
