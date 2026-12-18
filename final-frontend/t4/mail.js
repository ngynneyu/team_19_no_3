import { expect, call, origin, password } from './fixtures.js'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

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
export function picture(size = 1024) {
  const buffer = Buffer.alloc(size)
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
    'base64',
  ).copy(buffer)
  return { name: 'test.png', mimeType: 'image/png', buffer }
}
export async function activation(form) {
  const text = await letter(form.email, 'Kích hoạt tài khoản')
  expect(text.includes(form.name) && text.includes('24 giờ')).toBe(true)
  const match = text.match(/https?:\/\/[^\s"<>]+\/user\/activate\.php\?token=[a-f0-9]{64}/)
  if (!match || new URL(match[0]).origin !== origin(8000)) throw Error('Sai liên kết kích hoạt')
  return new URL(match[0]).search
}
