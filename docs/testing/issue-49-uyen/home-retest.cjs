const fs = require('node:fs')
const path = require('node:path')
const Module = require('node:module')
const entry = path.resolve('tests/no48-env.cjs')
const runner = new Module(entry, module)
runner.filename = entry
runner.paths = [path.resolve('tests/node_modules'), ...module.paths]
const source = fs.readFileSync(entry, 'utf8')
  .replaceAll('5173', '18149')
  .replaceAll('8000', '18449')
  .replace(`fs.cpSync('final-api/app', path.join(copy, 'app'), { recursive: true })`, `fs.cpSync('final-api/app', path.join(copy, 'app'), { recursive: true })
    const cors = path.join(copy, 'app/common/api.php')
    const previous = fs.readFileSync(cors, 'utf8')
    assert.ok(previous.includes('http://127.0.0.1:5173'))
    fs.writeFileSync(cors, previous.replaceAll(':5173', ':18149'))`)
runner._compile(source, entry)
require.cache[entry] = runner
require('../../../tests/no48.cjs')
