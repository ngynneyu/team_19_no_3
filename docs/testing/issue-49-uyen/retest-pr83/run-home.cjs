const cp = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')

const { execFileSync } = cp
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'crm49-home-cli-'))
const inputFile = path.join(directory, 'input.sql')
const outputFile = path.join(directory, 'output.tsv')
process.once('exit', () => {
  for (const file of [inputFile, outputFile]) {
    if (fs.existsSync(file)) fs.unlinkSync(file)
  }
  fs.rmdirSync(directory)
})
cp.execFileSync = (exe, args, options) => {
  if (path.basename(exe) !== 'mysql.exe' || typeof options?.input !== 'string') {
    return execFileSync(exe, args, options)
  }
  const { input, ...rest } = options
  fs.writeFileSync(inputFile, input)
  const source = fs.openSync(inputFile, 'r')
  try {
    const output = fs.openSync(outputFile, 'w')
    try {
      execFileSync(exe, args, { ...rest, stdio: [source, output, 'pipe'] })
    } finally {
      fs.closeSync(output)
    }
  } finally {
    fs.closeSync(source)
  }
  return fs.readFileSync(outputFile, options.encoding)
}
require('../home-retest.cjs')
