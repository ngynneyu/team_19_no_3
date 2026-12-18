import assert from 'node:assert/strict'
import { loadRequired, requireTitles } from './required.js'

export default class RequiredReporter {
  constructor({ suite }) {
    this.suite = suite
  }

  onBegin(config, root) {
    this.root = root
  }

  verify() {
    const required = loadRequired(this.suite)
    const ids = (process.env.T4_IDS || '').split(',').filter(Boolean)
    const selected = this.suite === 't2'
      ? required
      : Object.fromEntries(['baseline', ...ids].map((id) => [id + '.spec.js', required[id + '.spec.js']]))
    const passed = {}
    // Generated cases point at the helper in test.location. Use the owning file suite.
    for (const project of this.root.suites) {
      for (const file of project.suites) {
        const name = file.title.replaceAll('\\', '/')
        const titles = passed[name] ??= []
        for (const test of file.allTests()) {
          assert(
            test.expectedStatus === 'passed' &&
              test.results.length &&
              test.results.every((result) => result.status === 'passed'),
            'Không đạt hoặc bỏ qua ' + file.title + ' · ' + test.title,
          )
          titles.push(test.title)
        }
      }
    }
    requireTitles(passed, selected)
    requireTitles(selected, passed)
  }

  onEnd(result) {
    if (result.status !== 'passed') return
    try {
      this.verify()
    } catch (error) {
      console.error(error.message)
      return { status: 'failed' }
    }
  }
}
