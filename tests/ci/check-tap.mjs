import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Node can exit successfully even when every test was skipped.
export function checkTap(report, minimum) {
  const totals = new Map()
  for (const [, field, value] of report.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)\r?$/gm))
    totals.set(field, Number(value))
  for (const field of ['fail', 'cancelled', 'skipped', 'todo'])
    assert.equal(totals.get(field), 0, 'Cần báo cáo TAP với 0 ' + field)
  assert(totals.get('pass') >= minimum, 'Cần ít nhất ' + minimum + ' ca đạt')
  assert.equal(totals.get('tests'), totals.get('pass'), 'Có ca chưa đạt')
}

if (import.meta.main)
  checkTap(readFileSync(process.argv[2], 'utf8'), Number(process.argv[3]))
