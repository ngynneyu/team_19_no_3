const assert = require('node:assert/strict')
const child = require('node:child_process')
const { spawnSync } = child
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sql05-stdout-'))
const output = path.join(dir, 'stdout.tsv')
const counts = { pipe: 0, file: 0 }
child.spawnSync = (exe, args, options) => {
  const match = options.input?.match(/^\/\* sql05-stdout (pipe|file) (\d+) \*\//)
  if (!match) return spawnSync(exe, args, options)
  const [, transport, id] = match
  let result
  if (transport === 'pipe') {
    result = spawnSync(exe, args, options)
  } else {
    const fd = fs.openSync(output, 'w')
    try {
      result = spawnSync(exe, args, { ...options, stdio: ['pipe', fd, 'pipe'] })
    } finally {
      fs.closeSync(fd)
    }
    result.stdout = fs.readFileSync(output, 'utf8')
  }
  if (result.stdout === '') {
    counts[transport]++
    console.log('EMPTY', transport, id, 'status', result.status, 'stderr bytes', result.stderr.length, 'signal', result.signal)
  }
  return result
}
const isolated = require('../../../tests/no50/env.cjs')
isolated({sql: true}, async ({sql, verify}) => {
  await verify()
  sql('CREATE TABLE probe_stdout (id INT PRIMARY KEY)')
  try {
    for (let i = 1; i <= 400; i++) {
      const kind = i % 2 === 0 ? 'file' : 'pipe'
      const result = sql('/* sql05-stdout ' + kind + ' ' + i + ' */ INSERT INTO probe_stdout VALUES (' + i + '); SELECT 49005;')
      if (result === '') {
        const count = sql('SELECT COUNT(*) FROM probe_stdout WHERE id=' + i)
        assert.equal(count, '1', 'The database must have executed the input')
        console.log('COMMITTED', i, count)
      } else {
        assert.equal(result, '49005')
      }
      if (i % 100 === 0) console.log('PROGRESS', i)
    }
    console.log('SUMMARY', JSON.stringify(counts), '200 calls each')
    assert.equal(counts.file, 0)
  } finally {
    sql('DROP TABLE probe_stdout')
  }
}).catch(error => {
  console.error(error.stack)
  process.exitCode = 1
}).finally(() => {
  if (fs.existsSync(output)) fs.unlinkSync(output)
  fs.rmdirSync(dir)
})
