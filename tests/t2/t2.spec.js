import { expect, test } from '@playwright/test'

const api = 'http://127.0.0.1:8000/app/controller/'

async function login(page, identifier, name) {
  await page.goto('/')
  await page.getByLabel('Email hoặc Login ID').fill(identifier)
  // Public demo fixture from database/01_admins_users.sql, never a real account.
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Test@123456')
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  const account = page.getByRole('button', { name })
  await expect(account).toBeVisible()
  await page.reload()
  await expect(account).toBeVisible()
}

async function logout(page, name) {
  await page.getByRole('button', { name }).click()
  await page.getByRole('button', { name: 'Logout' }).click()
  await expect(page.getByLabel('Email hoặc Login ID')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Email hoặc Login ID')).toBeVisible()
  expect((await page.request.get(api + 'session.php')).status()).toBe(401)
}

test('Admin có Home riêng, bị chặn ở API khách hàng và đơn hàng', async ({ page }) => {
  await login(page, 'admin001', 'admin001')
  const nav = page.getByRole('navigation')
  await expect(nav.getByText('Quản lý user')).toBeVisible()
  await expect(nav.getByText('Khách hàng')).toHaveCount(0)
  for (const endpoint of ['customers.php', 'orders.php']) {
    const response = await page.request.get(api + endpoint)
    expect(response.status()).toBe(403)
    expect((await response.json()).errors.reason).toBe('wrong_role')
  }
  await logout(page, 'admin001')
})

// Match both the rendered row and the actual API result to the independent T2 seed.
async function search(page, endpoint, param, value, id, text) {
  const result = page.waitForResponse(response =>
    response.request().method() === 'GET' &&
    response.url().startsWith(api + endpoint + '?') &&
    new URL(response.url()).searchParams.get(param) === value)
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click()
  const response = await result
  expect(response.status()).toBe(200)
  const { data } = await response.json()
  expect(data.total).toBe(1)
  expect(data.items.map(row => row.id)).toEqual([id])
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(text)
}

for (const user of [
  { email: 'user01@example.test', name: 'Nguyễn Văn An', customer: 'Nguyễn Văn An', customerId: 1, orderId: 1 },
  { email: 'user02@example.test', name: 'Trần Thị Bình', customer: 'Nguyễn Hải An', customerId: 25, orderId: 49 },
]) {
  test(`No6 và No11 cùng mã KH00001 nhưng đúng chủ · ${user.email}`, async ({ page }) => {
    await login(page, user.email, user.name)
    const nav = page.getByRole('navigation')
    await nav.getByText('Khách hàng').click()
    await expect(page.locator('tbody tr').first()).toBeVisible()
    const keyword = page.getByLabel('Từ khóa tìm khách hàng', { exact: true })
    for (const value of ['KH00001', 'customer001@', '900000001']) {
      await keyword.fill(value)
      await search(page, 'customers.php', 'q', value, user.customerId, user.customer)
    }
    await keyword.fill('KH-KHONG-CO-04')
    await page.getByRole('button', { name: 'Tìm kiếm' }).click()
    await expect(page.getByText(/Không tìm thấy khách hàng/)).toBeVisible()

    await nav.getByText('Đơn hàng').click()
    await page.getByPlaceholder('Mã hoặc tên khách hàng').fill('KH00001')
    await page.getByPlaceholder('Tên sản phẩm').fill('Cà phê')
    await search(page, 'orders.php', 'product', 'Cà phê', user.orderId, 'DH000001')
    await expect(page.locator('tbody tr')).toContainText(user.customer)
    await logout(page, user.name)
  })
}

test('No6 giữ bộ lọc Lead khi đổi trang và số dòng', async ({ page }) => {
  await login(page, 'user01@example.test', 'Nguyễn Văn An')
  await page.getByRole('navigation').getByText('Khách hàng').click()
  await page.getByRole('checkbox', { name: 'Lead', exact: true }).check()
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click()
  await expect(page.getByText('12 kết quả', { exact: true })).toBeVisible()
  const rows = page.locator('tbody tr')
  await expect(rows).toHaveCount(10)
  await page.getByRole('button', { name: 'Sau', exact: true }).click()
  await expect(rows).toHaveCount(2)
  await expect(rows.first().locator('td').first()).toHaveText('11')
  await expect(page.getByText('12 kết quả', { exact: true })).toBeVisible()
  await page.getByLabel('Dòng mỗi trang').selectOption('20')
  await expect(rows).toHaveCount(12)
  await expect(rows.first().locator('td').first()).toHaveText('1')
  await expect(page.getByRole('checkbox', { name: 'Lead', exact: true })).toBeChecked()
})

test('No9 mở từ No6 và No11, hiển thị đủ thẻ và chặn ID của User khác', async ({ page }) => {
  await login(page, 'user01@example.test', 'Nguyễn Văn An')
  await page.getByRole('navigation').getByText('Khách hàng').click()
  await page.getByLabel('Từ khóa tìm khách hàng', { exact: true }).fill('KH00001')
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click()
  await page.locator('tbody').getByRole('link', { name: 'Nguyễn Văn An', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Nguyễn Văn An' })).toBeVisible()
  const cards = page.locator('.detail-totals dd')
  await expect(cards).toHaveCount(6)
  await expect(cards.nth(0)).toHaveText('3')
  await expect(cards.nth(1)).toHaveText('780.000 đ')
  await expect(cards.nth(2)).toHaveText('330.000 đ')
  await expect(cards.nth(3)).toHaveText('450.000 đ')
  const orders = page.getByRole('region', { name: 'Đơn hàng của khách hàng' })
  await expect(orders.locator('tbody tr')).toHaveCount(4)
  await expect(orders.getByText('Đã hủy', { exact: true })).toBeVisible()
  const dates = await orders.locator('tbody .row-note').allTextContents()
  expect(dates).toEqual([...dates].sort().reverse())
  await page.getByRole('navigation').getByText('Đơn hàng').click()
  await page.getByPlaceholder('Mã hoặc tên khách hàng').fill('KH00001')
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click()
  await expect(page.locator('tbody a[href="#customer?id=1"]')).toHaveCount(4)
  await page.locator('tbody a[href="#customer?id=1"]').first().click()
  await expect(page).toHaveURL(/#customer\?id=1$/)
  await page.getByRole('link', { name: 'Tạo đơn hàng' }).click()
  await expect(page.locator('#customer_id')).toHaveValue('1')
  await page.goto('/#customer?id=25')
  await expect(page).toHaveURL(/#customers$/)
  await expect(page.getByText('Không tìm thấy khách hàng.', { exact: true })).toBeVisible()
})
