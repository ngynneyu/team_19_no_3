import { expect, call, origin, password } from './fixtures.js'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'

const mailbox = 'http://127.0.0.1:8025/api/v1/messages'
export async function messages(email) {
  const list = await (await fetch(mailbox + '?limit=500')).json()
  return list.messages.filter((m) => !email || m.To.some((to) => to.Address === email))
}
export async function letter(email, subject) {
  await expect.poll(async () => (await messages(email)).length).toBe(1)
  const [mail] = await messages(email)
  expect(mail.To.map((to) => to.Address)).toEqual([email])
  expect(mail.Subject).toBe('[Quản lý khách hàng (CRM)] ' + subject)
  const full = await (await fetch('http://127.0.0.1:8025/api/v1/message/' + mail.ID)).json()
  return full.Text || full.HTML
}
export const signup = (email) => ({
  email,
  name: 'An Nguyễn',
  password,
  password_confirm: password,
  step: 'save',
})
export const register = (ctx, form, status = 200, port = 8000) =>
  call(ctx, 'register', 'POST', form, status, port)
export const files = () => readdirSync(join(process.env.T4_API_DIR, 'web/avatar')).sort()
function chunk(type, data) {
  const bytes = Buffer.alloc(data.length + 12)
  bytes.writeUInt32BE(data.length)
  bytes.write(type, 4)
  data.copy(bytes, 8)
  bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4)
  return bytes
}
export function picture(size = 1024) {
  // One grayscale pixel. Pad inside a valid ancillary chunk, not after IEND.
  const header = Buffer.from('89504e470d0a1a0a', 'hex')
  const ihdr = chunk('IHDR', Buffer.from('00000001000000010800000000', 'hex'))
  const data = chunk('IDAT', deflateSync(Buffer.from([0, 128])))
  const end = chunk('IEND', Buffer.alloc(0))
  const padding = Buffer.alloc(size - header.length - ihdr.length - data.length - end.length - 12, 65)
  padding.write('Comment\0')
  const buffer = Buffer.concat([header, ihdr, chunk('tEXt', padding), data, end])
  return { name: 'test.png', mimeType: 'image/png', buffer }
}
export async function activation(form) {
  const text = await letter(form.email, 'Kích hoạt tài khoản')
  expect(text.includes(form.name) && text.includes('24 giờ')).toBe(true)
  const match = text.match(/https?:\/\/[^\s"<>]+\/user\/activate\.php\?token=[a-f0-9]{64}/)
  if (!match || new URL(match[0]).origin !== origin(8000)) throw Error('Sai liên kết kích hoạt')
  return new URL(match[0]).search
}
