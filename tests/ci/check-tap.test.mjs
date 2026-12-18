import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { checkTap } from './check-tap.mjs'

test('Node vẫn trả 0 khi có skip hoặc todo, CI phải từ chối dù đã đủ số ca đạt', () => {
  // Run a standalone TAP process, not a test-runner worker using the parent IPC format.
  const env = { ...process.env }
  delete env.NODE_TEST_CONTEXT
  for (const extra of ['skip', 'todo']) {
    const run = spawnSync(process.execPath, ['--test-reporter=tap', '--input-type=module'], {
      input: "import test from 'node:test'; test('A', () => {}); test." + extra + "('B')",
      encoding: 'utf8',
      env,
    })
    assert.equal(run.status, 0)
    assert.throws(() => checkTap(run.stdout, 1), /skipped|todo/)
  }
})

test('chỉ chấp nhận báo cáo đầy đủ, cho phép tăng số ca đạt', () => {
  const tap = '# tests 2\n# pass 2\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n'
  checkTap(tap, 2)
  checkTap(tap, 1)
  assert.throws(() => checkTap(tap, 3))
  assert.throws(() => checkTap('', 1))
  assert.throws(() => checkTap(tap.replace('# skipped 0', ''), 1))
  assert.throws(() => checkTap(tap.replace('# cancelled 0', '# cancelled 1'), 1))
})
