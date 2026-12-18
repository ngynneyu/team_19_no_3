import test from 'node:test'
import assert from 'node:assert/strict'
import { loadRequired, requireTitles, validateManifest } from './required.js'
import RequiredReporter from './required-reporter.js'

test('không được xóa ca cùng tên trong danh sách T2 hoặc T4, kể cả khi thay bằng ca khác', () => {
  for (const [suite, file] of [['t2', 't2.spec.js'], ['t4', '31.spec.js']]) {
    const base = loadRequired(suite)
    const edited = structuredClone(base)
    edited[file].pop()
    assert.throws(() => validateManifest(suite, edited))
    edited[file].push('một ca khác')
    assert.throws(() => requireTitles(edited, base))
    requireTitles(base, base)
  }
})

test('không đếm trùng tên hoặc dùng kết quả từ file khác', () => {
  const required = { 'a.spec.js': ['A', 'B'] }
  assert.throws(() => requireTitles({ 'a.spec.js': ['A', 'A'], 'b.spec.js': ['B'] }, required))
  assert.throws(() => validateManifest('t2', { 't2.spec.js': ['A', 'B', 'B'] }))
})

test('reporter chặn ca thiếu, skip tĩnh, skip khi chạy, fail dự kiến và ca chưa chạy', () => {
  const reporter = new RequiredReporter({ suite: 't2' })
  const file = 't2.spec.js'
  const tests = loadRequired('t2')[file].map((title) => ({
    title, expectedStatus: 'passed', results: [{ status: 'passed' }],
  }))
  reporter.onBegin({}, { suites: [{ suites: [{ title: file, allTests: () => tests }] }] })
  reporter.verify()
  const original = tests.pop()
  assert.throws(() => reporter.verify())
  for (const patch of [
    { expectedStatus: 'skipped' },
    { results: [{ status: 'skipped' }] },
    { expectedStatus: 'failed', results: [{ status: 'failed' }] },
    { results: [] },
  ]) {
    tests.push({ ...original, ...patch })
    assert.throws(() => reporter.verify())
    tests.pop()
  }
})
