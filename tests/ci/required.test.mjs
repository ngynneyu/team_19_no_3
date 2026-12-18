import test from 'node:test'
import assert from 'node:assert/strict'
import { loadRequired, requireTitles, validateManifest } from './required.js'
import RequiredReporter from './required-reporter.js'

test('kiểm ngưỡng cố định kể cả khi danh sách thực tế có thêm ca', () => {
  for (const [suite, file, count] of [['t2', 't2.spec.js', 3], ['t4', '31.spec.js', 15]]) {
    const base = loadRequired(suite)
    const titles = Array.from({ length: count }, (_, i) => 'Ca ' + i)
    assert.throws(() => validateManifest(suite, { ...base, [file]: titles.slice(1) }))
    validateManifest(suite, { ...base, [file]: titles })
    validateManifest(suite, { ...base, [file]: [...titles, 'Ca mới'] })
  }
})

test('được thêm ca, không được bỏ hoặc thay tên ca đã ghép dù tổng không giảm', () => {
  const base = { 'example.spec.js': ['A', 'B'] }
  requireTitles({ 'example.spec.js': ['A', 'B', 'C'] }, base)
  assert.throws(() => requireTitles({ 'example.spec.js': ['A'] }, base))
  assert.throws(() => requireTitles({ 'example.spec.js': ['A', 'C'] }, base))
})

test('không đếm trùng tên hoặc dùng kết quả từ file khác', () => {
  const required = { 'a.spec.js': ['A', 'B'] }
  assert.throws(() => requireTitles({ 'a.spec.js': ['A', 'B', 'A'] }, required), /Trùng tên/)
  assert.throws(() => requireTitles({ 'a.spec.js': ['A', 'A'], 'b.spec.js': ['B'] }, required))
  assert.throws(() => validateManifest('t2', { 't2.spec.js': ['A', 'B', 'B'] }))
})

test('reporter chặn ca thiếu, skip tĩnh, skip khi chạy, fail dự kiến và ca chưa chạy', () => {
  const reporter = new RequiredReporter({ suite: 't2' })
  const suites = Object.entries(loadRequired('t2')).map(([file, titles]) => {
    const cases = titles.map((title) => ({ title, expectedStatus: 'passed', results: [{ status: 'passed' }] }))
    return { title: file, allTests: () => cases }
  })
  reporter.onBegin({}, { suites: [{ suites }] })
  reporter.verify()
  const tests = suites.find((s) => s.title === 't2.spec.js').allTests()
  tests.push({ ...tests[0], parent: { title: 'Nhóm khác' } })
  assert.throws(() => reporter.verify(), /Trùng tên/)
  tests.pop()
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
