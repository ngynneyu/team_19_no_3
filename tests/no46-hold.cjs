// Hold real responses until the test releases them, including duplicate focus checks.
module.exports = async function hold(page, url, options, timeoutMs = 12000) {
  const ready = Promise.withResolvers()
  const resume = Promise.withResolvers()
  const deliveries = []
  // Several routes can be armed together and awaited in sequence.
  ready.promise.catch(() => {})
  const intercept = async route => {
    let response, body
    try {
      response = await route.fetch({ timeout: timeoutMs })
      body = await response.body()
    } catch (error) {
      ready.reject(error)
      await route.abort().catch(() => {})
      return
    }
    const delivery = resume.promise.then(() => route.fulfill({ response, body }).catch(() => {}))
    deliveries.push(delivery)
    ready.resolve()
    await delivery
  }
  await page.route(url, intercept, options)
  const timeout = setTimeout(() => {
    ready.reject(new Error('No delayed response'))
    resume.resolve()
  }, timeoutMs)
  return {
    ready: ready.promise,
    async release() {
      clearTimeout(timeout)
      // No request may have arrived. Never wait for an interceptor to start.
      resume.resolve()
      await Promise.all(deliveries)
      await page.unroute(url, intercept)
    },
  }
}
