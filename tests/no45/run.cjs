// Run from the repository root with both lockfiles installed.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const net = require('node:net')
const os = require('node:os')
const path = require('node:path')
const { execFileSync } = require('node:child_process')

async function checkPorts() {
  for (const port of [5173, 8000, 33447]) {
    const server = net.createServer()
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(port, '127.0.0.1', resolve)
    })
    await new Promise(resolve => server.close(resolve))
  }
}

async function run() {
  assert.equal(process.platform, 'win32')
  assert.ok(fs.existsSync('database/tests/05_reconcile.sql'), 'Run from the repository root')
  const env = { ...process.env }
  const browser = path.join(env.LOCALAPPDATA, 'ms-playwright/chromium-1248/chrome-win64/chrome.exe')
  if (!env.PW_EXECUTABLE_PATH && fs.existsSync(browser)) env.PW_EXECUTABLE_PATH = browser
  const execute = args => execFileSync(process.execPath, args, { stdio: 'inherit', env, windowsHide: true })
  const evidence = process.argv.includes('--record') ? fs.mkdtempSync(path.join(os.tmpdir(), 'no45-evidence-')) : null
  try {
    await checkPorts()
    if (!process.argv.includes('--live')) {
      execute(['tests/no47.cjs', '--t2'])
      await checkPorts()
    }
    if (evidence) env.NO45_EVIDENCE = evidence
    else delete env.NO45_EVIDENCE
    execute(['tests/no45/live.cjs'])
    if (evidence) {
      fs.cpSync(evidence, 'docs/testing/issue-45-no14/integrated', { recursive: true })
    }
  } finally {
    if (evidence) {
      assert.equal(path.dirname(path.resolve(evidence)), path.resolve(os.tmpdir()))
      assert.match(path.basename(evidence), /^no45-evidence-[a-zA-Z0-9]+$/)
      fs.rmSync(evidence, { recursive: true })
    }
  }
}
run().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
