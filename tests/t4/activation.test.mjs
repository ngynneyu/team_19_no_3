import test from 'node:test'
import assert from 'node:assert/strict'
import { activationUrl } from './helpers/activation.js'
import { activation, signup } from './helpers/mail.js'

const token = 'a'.repeat(64)
const link = 'http://127.0.0.1:8000/user/activate.php?token=' + token

test('giữ nguyên liên kết kích hoạt từ thư văn bản và HTML', () => {
  assert.equal(activationUrl({ Text: 'Mời mở ' + link + '\nHạn 24 giờ' }), link)
  assert.equal(activationUrl({ HTML: '<a href="' + link + '">Kích hoạt</a>' }), link)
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
    assert.throws(() => activationUrl({ Text: 'Mở ' + bad }), { message: 'Sai liên kết kích hoạt' })
  }
})

test('đọc href của nút HTML, không tin URL in trên nhãn hoặc trong chú thích', () => {
  const valid = '<a href="/help">Trợ giúp</a><a HREF=\'' + link + '\'><b>Kích hoạt</b></a>'
  assert.equal(activationUrl({ Text: link, HTML: valid }), link)
  for (const HTML of [
    '<a href="/wrong">' + link + '</a>',
    '<!--' + valid + '--><a href="/wrong">Kích hoạt</a>',
    valid.replace(token, 'b'.repeat(64)),
    valid.replace('/user/', '/wrong/user/'),
  ]) assert.throws(() => activationUrl({ Text: link, HTML }), /Sai liên kết kích hoạt/)
})

test('Mailpit có Text đúng và nút HTML sai vẫn bị từ chối', async (t) => {
  const form = signup('fixture@example.test')
  const greeting = form.name + ' · 24 giờ '
  const mail = { ID: 'fixture', Subject: '[Quản lý khách hàng (CRM)] Kích hoạt tài khoản', To: [{ Address: form.email }] }
  const full = { Text: greeting + link, HTML: greeting + '<a href="/wrong">Kích hoạt</a>' }
  t.mock.method(globalThis, 'fetch', async (url) => ({
    json: async () => url.includes('messages?') ? { messages: [mail] } : full,
  }))
  await assert.rejects(activation(form), /Sai liên kết kích hoạt/)
  full.HTML = greeting + '<a href="' + link + '">Kích hoạt</a>'
  assert.equal(await activation(form), link)
})
