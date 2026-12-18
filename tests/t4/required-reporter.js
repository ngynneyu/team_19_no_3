import { readFileSync } from 'node:fs'

// Collection alone cannot catch test.skip() inside a running test.
export default class RequiredReporter {
  passed = new Set()
  onTestEnd(test, result) {
    if (result.status === 'passed') this.passed.add(test.title)
  }
  onEnd(result) {
    if (result.status !== 'passed') return
    const required = JSON.parse(readFileSync(new URL('./required.json', import.meta.url)))
    for (const key of ['baseline', ...(process.env.T4_IDS || '').split(',').filter(Boolean)]) {
      for (const title of required[key + '.spec.js']) {
        if (!this.passed.has(title)) {
          console.error('Chưa chạy ca bắt buộc: ' + title)
          return { status: 'failed' }
        }
      }
    }
  }
}
