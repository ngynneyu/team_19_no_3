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
for (let id = 28; id <= 39; id++) {
  const file = listing.suites.find((s) => s.file.endsWith(id + '.spec.js'))
  assert(file, 'Thiếu bộ #' + id)
  const tests = file.specs.flatMap((s) => s.tests)
  assert(
    tests.length >= 3 && tests.every((t) => t.expectedStatus === 'passed'),
    'Thiếu ca hoặc có skip/fixme/fail ở #' + id,
  )
  console.log('#' + id + ' có ' + tests.length + ' ca được nhận diện (chưa chạy)')
}
