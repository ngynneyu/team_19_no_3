import test from 'node:test'
import assert from 'node:assert/strict'
import { activationUrl } from './helpers/activation.js'

const token = 'a'.repeat(64)
const link = 'http://127.0.0.1:8000/user/activate.php?token=' + token

test('giữ nguyên liên kết kích hoạt từ thư văn bản và HTML', () => {
  assert.equal(activationUrl('Mời mở ' + link + '\nHạn 24 giờ'), link)
  assert.equal(activationUrl('<a href="' + link + '">Kích hoạt</a>'), link)
})

test('từ chối sai đường dẫn, máy chủ, độ dài, đuôi và tham số thừa, không in token', () => {
  for (const bad of [
    link.replace('/user/', '/wrong/user/'),
    link.replace('8000', '8001'),
    link.slice(0, -1),
    link + 'a',
    link + 'z',
    link + '&token=extra',
    link + '#fragment',
  ]) {
    assert.throws(() => activationUrl('Mở ' + bad), { message: 'Sai liên kết kích hoạt' })
  }
})
