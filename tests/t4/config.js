import base from '../playwright.config.js'

const ids = process.env.T4_IDS?.split(',').filter(Boolean) || []
if (ids.some((id) => !/^(2[89]|3[0-9])$/.test(id))) throw Error('T4_IDS không hợp lệ')
export default {
  ...base,
  reporter: process.env.T4_ENFORCE === '1' && !process.argv.includes('--list') ? [['list'], ['./required-reporter.js']] : base.reporter,
  testDir: './specs',
  testMatch:
    process.env.T4_LIST === '1'
      ? '**/*.spec.js'
      : ['**/baseline.spec.js', ...ids.map((id) => '**/' + id + '.spec.js')],
  timeout: 60000,
  use: { ...base.use, timezoneId: 'Asia/Ho_Chi_Minh', trace: 'off', screenshot: 'off' },
}
