import { test as base, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { call, origin } from './contract.js'

export { expect, call, origin }
export const password = 'Test@123456' // public seed
export const frozen = '2030-01-02 12:00:00'
export const clock = (value) => writeFileSync(process.env.T4_CLOCK, value + '\n')
export const day = (offset = 0) =>
  new Date(Date.now() + 7 * 3600000 + offset * 86400000).toISOString().slice(0, 10)

function sql(query, ...values) {
  return JSON.parse(
    execFileSync('php', [join(import.meta.dirname, '../db.php')], {
      input: JSON.stringify([query, values]),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }),
  )
}

export async function verifyServers() {
  const hash = createHash('sha256').update(process.env.CRM_TEST_DB_MARKER).digest('hex')
  for (const port of [8000, 8001, 8002, 8003]) {
    const [actual, php, mysql] = await (await fetch(origin(port) + '/t4-ready.php')).json()
    if (actual !== hash) throw Error('Sai DB thử')
    if (port === 8003) expect([php, mysql]).toEqual([frozen, frozen])
  }
}

export const test = base.extend({
  crm: [
    async ({ playwright }, use) => {
      clock(frozen)
      await verifyServers()
      const avatarDir = join(process.env.T4_API_DIR, 'web/avatar')
      const original = new Set(readdirSync(avatarDir))
      const tag = 't4' + randomUUID().slice(0, 8)
      const email = (suffix = '') => tag + suffix + '@example.test'
      const contexts = []
      async function client(identifier, pass = password) {
        const ctx = await playwright.request.newContext()
        contexts.push(ctx)
        if (identifier) await call(ctx, 'login', 'POST', { identifier, password: pass })
        return ctx
      }
      function user(suffix = '', status = 1) {
        const id = sql(
          "INSERT INTO users(email,name,status,avatar,password) SELECT ?,?,?, '',password FROM users WHERE id=1",
          email(suffix),
          'Thử ' + suffix,
          status,
        )
        return { id, email: email(suffix) }
      }
      function customer(uid, code = 'KH00001', type = 1) {
        return sql(
          "INSERT INTO customers(user_id,code,name,email,customer_type,converted_at) VALUES (?,?,?,?,?,IF(?=2,'2025-01-01',NULL))",
          uid,
          code,
          'Khách ' + code,
          code.toLowerCase() + '@example.test',
          type,
          type,
        )
      }
      function order(uid, cid, number, status = 1, price = 100000, date = '2025-01-01') {
        return sql(
          `INSERT INTO orders(user_id,customer_id,order_code,order_date,product_name,quantity,unit_price,total_amount,payment_status,paid_amount)
        VALUES(?,?,?,?,'Cà phê',1,?,?,?,?)`,
          uid,
          cid,
          'DH' + String(number).padStart(6, '0'),
          date,
          price,
          price,
          status,
          status === 2 ? 50000 : status === 3 ? price : 0,
        )
      }
      const one = (query, ...params) => sql(query, ...params)[0]
      try {
        const a = user('a'),
          b = user('b')
        await use({
          a,
          b,
          email,
          user,
          customer,
          order,
          client,
          sql,
          one,
          tag,
          admin: () => client('admin001'),
          actor: () => client(a.email),
        })
      } finally {
        clock(frozen)
        await Promise.all(contexts.map((ctx) => ctx.dispose()))
        for (const table of ['orders', 'customer_activities', 'customers'])
          sql(
            'DELETE FROM ' + table + ' WHERE user_id IN (SELECT id FROM users WHERE email LIKE ?)',
            tag + '%@example.test',
          )
        sql('DELETE FROM users WHERE email LIKE ?', tag + '%@example.test')
        for (const file of readdirSync(avatarDir, { withFileTypes: true })) {
          if (file.isFile() && !original.has(file.name)) unlinkSync(join(avatarDir, file.name))
        }
      }
    },
    { auto: true },
  ],
})

export async function denied(ctx, key, method, data, reason) {
  const result = await call(ctx, key, method, data, 403)
  expect(result.errors.reason).toBe(reason)
}

// Compare only business fields. Login updates last_login and updated.
export function snapshot(c) {
  return JSON.stringify([
    c.sql(
      'SELECT id,status,avatar,email,name,SHA2(password,256) AS digest,reset_requested,reset_requested_at,token_expired,SHA2(activation_token,256) AS activation FROM users WHERE email LIKE ? ORDER BY id',
      c.tag + '%',
    ),
    ...['orders', 'customers', 'customer_activities'].map((table) =>
      c.sql('SELECT * FROM ' + table + ' WHERE user_id IN (?,?) ORDER BY id', c.a.id, c.b.id),
    ),
  ])
}

export function privateApi(id, key, method, make, admin = false, action = '') {
  const title = ['#' + id, key, method, action].join(' ').trim()
  test(title + ' · từ chối khách, sai vai trò, sau logout và phiên bị khóa', async ({ crm: c }) => {
    const data = make(c)
    const before = snapshot(c)
    await denied(await c.client(), key, method, data, 'session_required')
    await denied(await (admin ? c.actor() : c.admin()), key, method, data, 'wrong_role')
    const ctx = await (admin ? c.admin() : c.actor())
    await call(ctx, 'logout', 'POST')
    await denied(ctx, key, method, data, 'session_required')
    if (!admin) {
      const locked = await c.actor()
      c.sql('UPDATE users SET status=2 WHERE id=?', c.a.id)
      await denied(locked, key, method, data, 'session_required')
      c.sql('UPDATE users SET status=1 WHERE id=?', c.a.id)
      await denied(locked, key, method, data, 'session_required')
    }
    expect(snapshot(c) === before).toBe(true)
  })
  if (method !== 'GET')
    test(title + ' · thao tác ghi thiếu CSRF bị chặn', async ({ crm: c }) => {
      const data = make(c)
      const before = snapshot(c)
      await call(await (admin ? c.admin() : c.actor()), key, method, data, 403, 8000, false)
      expect(snapshot(c) === before).toBe(true)
    })
}

export async function invalid(ctx, key, valid, cases, method = 'POST') {
  for (const [field, patch] of cases) {
    await base.step('Từ chối ' + field, async () => {
      const res = await call(ctx, key, method, { ...valid, ...patch }, 422)
      if (field !== '*') expect(Object.hasOwn(res.errors, field), field).toBeTruthy()
    })
  }
}

// Force a real DB error on the second write, without changing foreign keys.
export async function rejectUpdate(c, condition, run) {
  c.sql('ALTER TABLE customers ADD CONSTRAINT t4_reject CHECK (' + condition + ')')
  try {
    await run()
  } finally {
    c.sql('ALTER TABLE customers DROP CHECK t4_reject')
  }
}

export async function enter(page, identifier, pass = password) {
  await page.goto('/')
  await page.getByLabel('Email hoặc Login ID').fill(identifier)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(pass)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(page.getByRole('navigation')).toBeVisible()
}
