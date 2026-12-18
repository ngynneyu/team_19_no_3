import { expect } from '@playwright/test'

export function hasCustomerId(url, id) {
  const hash = new URLSearchParams(url.hash.split('?')[1] || '')
  const ids = [...url.searchParams.getAll('customer_id'), ...hash.getAll('customer_id')]
  return ids.length === 1 && ids[0] === String(id)
}

export async function checkFirstCustomer(response, id) {
  expect(response.status()).toBe(200)
  expect(await response.json()).toMatchObject({
    success: true, code: 200, data: { id, name: 'Khách ONE' },
  })
}

export function customerPicker(page) {
  const options = { name: /^Khách hàng\s*\*?$/ }
  return page.getByRole('combobox', options)
    .or(page.getByRole('textbox', options))
    .or(page.getByRole('searchbox', options))
}

export async function chooseCustomer(page, id) {
  const picker = customerPicker(page)
  if (await picker.evaluate((el) => el.tagName === 'SELECT')) {
    // The form can render before the customer request finishes.
    const choices = picker.locator('option').filter({ hasText: /KH00001|ABC/ })
    await expect(choices).toHaveText([/KH00001.*Anh Nguyễn/, /ABC.*Khách ABC/])
    await picker.selectOption(String(id))
  } else {
    await picker.fill('KH00001')
    await page.getByRole('option', { name: /KH00001.*Anh Nguyễn/ }).click()
  }
}

// Only unsigned whole đồng, optionally grouped with a consistent separator.
export function displayedAmount(text) {
  const value = text.trim().replace(/[\u00a0\u202f]/g, ' ')
  const match = value.match(/^(\d+|\d{1,3}([., ])\d{3}(?:\2\d{3})*)\s*(?:₫|đ|vnđ|vnd)?$/i)
  return match ? match[1].replace(/[., ]/g, '') : null
}

export async function totalsUI(page, prefix, values) {
  for (const [i, field] of ['revenue', 'paid', 'debt'].entries()) {
    const value = page.getByTestId(prefix + '-' + field)
    await expect(value).toBeVisible()
    await expect.poll(async () => displayedAmount(await value.innerText())).toBe(String(values[i]))
  }
}

export async function customerCards(page, day) {
  const count = page.getByTestId('customer-order-count')
  await expect(count).toBeVisible()
  await expect(count).toHaveText('1')
  await totalsUI(page, 'customer', [200000, 50000, 150000])
  for (const [field, month] of [['last-activity', '01'], ['next-contact', '02']]) {
    const date = page.getByTestId(field)
    await expect(date).toBeVisible()
    await expect(date).toContainText('2025-' + month + '-0' + day)
  }
}
