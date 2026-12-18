import { readFileSync } from 'node:fs'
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
const required = JSON.parse(readFileSync(new URL('./required.json', import.meta.url)))
for (const key of ['baseline', ...Array.from({ length: 12 }, (_, i) => String(28 + i))])
  assert(required[key + '.spec.js']?.length, 'Thiếu danh sách ' + key)
for (const [name, titles] of Object.entries(required)) {
  const specs = listing.suites.find((s) => s.file === name)?.specs || []
  for (const title of titles)
    assert(
      specs.some(
        (s) => s.title === title && s.tests.length && s.tests.every((t) => t.expectedStatus === 'passed'),
      ),
      name + ' thiếu hoặc bỏ qua ' + title,
    )
}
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
