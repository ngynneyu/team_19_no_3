import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { chromium } from '@playwright/test'
import { checkDuplicate } from './helpers/customer.js'
import { chooseCustomer, customerCards, displayedAmount, totalsUI } from './helpers/ui.js'

let browser
before(async () => { browser = await chromium.launch() })
after(async () => { await browser?.close() })

test('No7/8 yêu cầu đúng ô, mã và tên khi trùng liên hệ', () => {
  for (const [field, label] of [['email', 'Email'], ['phone', 'Số điện thoại']]) {
    const message = label + ' đã có ở khách hàng DUP – Mai Linh.'
    checkDuplicate({ [field]: message }, field)
    assert.throws(() => checkDuplicate({ name: message }, field))
    assert.throws(() => checkDuplicate({ [field]: message.replace('DUP – ', '') }, field))
    assert.throws(() => checkDuplicate({ [field]: message.replace('Mai Linh', 'Sai tên') }, field))
  }
})

test('No11 không đổi số âm thành số dương hay ghép các chữ số rời', () => {
  for (const text of ['1.250.000 đ', '1,250,000 VND', '1\u202f250\u202f000 ₫', '1250000'])
    assert.equal(displayedAmount(text), '1250000')
  for (const text of ['-1.250.000 đ', '−1.250.000', '(1.250.000)', '12.50.000', '1,250.000', '1 đ 250000'])
    assert.equal(displayedAmount(text), null)
})

test('No12 chờ danh sách khách tải trễ với cả hai kiểu gắn nhãn select', async (t) => {
  const page = await browser.newPage()
  t.after(() => page.close())
  for (const markup of [
    '<label for="c">Khách hàng</label><select id="c"></select>',
    '<label>Khách hàng<select></select></label>',
  ]) {
    await page.setContent(markup)
    await page.evaluate(() => {
      setTimeout(() => {
        document.querySelector('select').innerHTML =
          '<option value="">Chọn</option><option value="7">KH00001 – Anh Nguyễn</option>' +
          '<option value="8">ABC – Khách ABC</option>'
      }, 250)
    })
    await chooseCustomer(page, 7)
    assert.equal(await page.locator('select').inputValue(), '7')
  }
})

test('No12 vẫn chọn được khách qua ô tìm kiếm', async (t) => {
  const page = await browser.newPage()
  t.after(() => page.close())
  await page.setContent('<label>Khách hàng<input type="search"></label>' +
    '<button role="option" onclick="this.remove()">KH00001 – Anh Nguyễn</button>')
  await chooseCustomer(page, 7)
  assert.equal(await page.locator('input').inputValue(), 'KH00001')
  assert.equal(await page.getByRole('option').count(), 0)
})

test('No9 kiểm đủ sáu thẻ hiển thị, không lấy nhầm tổng của No11', async (t) => {
  const page = await browser.newPage()
  t.after(() => page.close())
  await page.setContent([
    ['customer-order-count', '1'], ['customer-revenue', '200.000 đ'], ['customer-paid', '50.000'],
    ['customer-debt', '150.000 ₫'], ['last-activity', '2025-01-02'], ['next-contact', '2025-02-02'],
    ['orders-revenue', '1.600.000'], ['orders-paid', '350.000'], ['orders-debt', '1.250.000'],
  ].map(([key, text]) => '<div data-testid="' + key + '">' + text + '</div>').join(''))
  await totalsUI(page, 'orders', [1600000, 350000, 1250000])
  await customerCards(page, 2)
  await page.getByTestId('customer-debt').evaluate((el) => { el.hidden = true })
  await assert.rejects(customerCards(page, 2), /customer-debt/)
})
