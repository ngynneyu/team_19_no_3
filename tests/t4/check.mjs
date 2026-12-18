import { loadRequired, requireTitles } from '../ci/required.js'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

// Playwright imports and collects every case, including features not yet delivered.
const listing = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/@playwright/test/cli.js', 'test', '--config', 't4/config.js', '--list', '--reporter=json'],
    { env: { ...process.env, T4_LIST: '1' }, encoding: 'utf8' },
  ),
)
const required = loadRequired('t4')
const collected = {}
function collect(suite) {
  return [...suite.specs, ...(suite.suites || []).flatMap(collect)]
}
for (const suite of listing.suites) {
  const specs = collect(suite)
  for (const spec of specs)
    assert(
      spec.tests.length && spec.tests.every((test) => test.expectedStatus === 'passed'),
      suite.file + ' có skip/fixme/fail ở ' + spec.title,
    )
  collected[suite.file] = specs.map((spec) => spec.title)
  console.log(suite.file + ' có ' + specs.length + ' ca được nhận diện (chưa chạy)')
}
requireTitles(collected, required)
requireTitles(required, collected)
