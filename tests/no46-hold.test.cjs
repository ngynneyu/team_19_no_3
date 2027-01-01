const assert = require('node:assert/strict')
const test = require('node:test')
const hold = require('./no46-hold.cjs')

function fakePage() {
  return {
    route(url, handler) { this.handler = handler },
    unroute(url, handler) {
      assert.equal(handler, this.handler)
      this.handler = null
    },
  }
}

test('F09 missing request times out and releases without waiting for a handler', { timeout: 1000 }, async () => {
  const page = fakePage()
  const gate = await hold(page, 'session.php', {}, 20)
  try {
    await assert.rejects(gate.ready, /No delayed response/)
  } finally {
    await gate.release()
  }
  assert.equal(page.handler, null)
})

test('F09 fetch failure rejects the waiting test and releases the route', { timeout: 1000 }, async () => {
  const page = fakePage()
  const gate = await hold(page, 'csrf.php')
  let aborted = false
  try {
    const failed = assert.rejects(gate.ready, /fetch failed/)
    await page.handler({
      async fetch() { throw new Error('fetch failed') },
      async abort() { aborted = true },
    })
    await failed
    assert.ok(aborted)
  } finally {
    await gate.release()
  }
  assert.equal(page.handler, null)
})

test('F09 release delivers the captured response before removing interception', { timeout: 1000 }, async () => {
  const page = fakePage()
  const gate = await hold(page, 'session.php')
  let delivered
  const request = page.handler({
    async fetch() { return { body: async () => Buffer.from('old') } },
    async fulfill({ body }) {
      await new Promise(resolve => setImmediate(resolve))
      if (page.handler) delivered = body.toString()
    },
  })
  await gate.ready
  assert.equal(delivered, undefined)
  await gate.release()
  await request
  assert.equal(delivered, 'old')
  assert.equal(page.handler, null)
})
