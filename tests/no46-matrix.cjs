// Invoked only inside the private No5 environment. Case order matches the review CSV.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { expect } = require('@playwright/test')

const fields = ['none', 'name', 'photo', 'both']
const NAME = 1
const PHOTO = 2

function * cases() {
  let id = 0
  for (const mode of ['focus', 'hash', 'lost', 'conflict', 'conflictFail', 'lostFail']) {
    for (let local = 0; local < fields.length; local++) {
      for (let remote = 1; remote < fields.length; remote++) {
        // Only overlapping edits can produce a real 409 (7 pairs instead of 12).
        if (mode.startsWith('conflict') && !(local & remote)) continue
        yield { id: ++id, mode, local, remote }
      }
    }
  }
}

module.exports = async function checkDrafts({
  page, api, avatars, value, json, elsewhere, image, saveProfile, assertCurrentProfile,
  profile, header, avatar, name, file, preview, save, reloadProfile,
}) {
  const profileGet = /\/profile\.php\?/
  const failures = []
  let total = 0
  let clears = 0
  const intermediateChecks = []
  const onDisk = url => fs.existsSync(path.join(avatars, path.basename(url)))
  let writes = 0
  const countWrites = request => {
    if (request.url() === api + '/profile.php' && request.method() === 'POST') writes++
  }

  async function refresh({ mode, id }, latest, src) {
    const failedRead = mode.endsWith('Fail')
    const resume = Promise.withResolvers()
    try {
      if (failedRead) {
        await page.route(profileGet, async route => {
          await resume.promise
          await route.abort()
        }, { times: 1 })
        const started = page.waitForRequest(profileGet)
        await reloadProfile.click()
        await started
      }
      const checked = page.waitForResponse(r => r.url().split('?')[0] === api + '/session.php')
      if (failedRead || mode === 'hash') {
        await page.evaluate(i => { location.hash = 'profile?id=' + i }, id)
      } else {
        await page.evaluate(() => window.dispatchEvent(new Event('focus')))
      }
      await json(await checked)
      await expect(header).toHaveText(latest.name)
      await expect(avatar).toHaveAttribute('src', src)
    } finally {
      resume.resolve()
    }
    if (failedRead) {
      await expect(reloadProfile).toBeEnabled()
      await expect(profile.getByText(/Không thể nhận dữ liệu/)).toBeVisible()
    }
    await expect(name).toBeVisible()
  }

  async function runCase(test) {
    const { id, mode, local, remote } = test
    const lost = mode.startsWith('lost')
    const conflict = mode.startsWith('conflict')
    const start = (await elsewhere('Start ' + id, true)).data
    await page.reload()
    await expect(name).toHaveValue(start.name)
    const draft = 'Local ' + id
    if (local & NAME) await name.fill(draft)
    if (local & PHOTO) await file.setInputFiles(image())
    const selected = await preview.getAttribute('src')
    let priorAvatar = start.avatar_url
    if (lost) {
      let committed
      await page.route(api + '/profile.php', async route => {
        committed = await route.fetch()
        await route.abort()
      }, { times: 1 })
      await save.click()
      await expect(reloadProfile).toBeVisible()
      priorAvatar = (await json(committed)).data.avatar_url
      if (local & PHOTO) {
        assert.notEqual(priorAvatar, start.avatar_url)
        assert.equal(priorAvatar, '/web/avatar/' + value('avatar'))
        assert.ok(onDisk(priorAvatar))
        assert.ok(!onDisk(start.avatar_url))
      }
    }
    const prior = lost && (local & NAME) ? draft : start.name
    const remoteName = remote & NAME ? 'Remote ' + id : prior
    const latest = (await elsewhere(remoteName, !!(remote & PHOTO))).data
    const src = new URL(latest.avatar_url, api).href
    if (remote & PHOTO) {
      assert.notEqual(latest.avatar_url, priorAvatar)
      assert.ok(!onDisk(priorAvatar))
      if (lost && (local & PHOTO)) intermediateChecks.push(id)
    }
    assert.ok(onDisk(latest.avatar_url))
    if (conflict) {
      assert.equal((await saveProfile(409)).errors.reason, 'profile_conflict')
      await expect(reloadProfile).toBeVisible()
    }
    await refresh(test, latest, src)
    await expect(profile.locator('.banner--success')).toHaveCount(0)
    const locked = lost || !!(local & remote)
    assert.equal(await save.isDisabled(), locked)
    assert.equal(await file.isDisabled(), lost)

    // Collect display discrepancies across all pairs, with no account data in logs.
    const errors = []
    if (await name.inputValue() !== (local & NAME ? draft : remoteName)) errors.push('name')
    if (await preview.getAttribute('src') !== (local & PHOTO ? selected : src)) errors.push('photo')
    assert.equal(!!(await file.inputValue()), !!(local & PHOTO))
    if ((local & PHOTO) && !lost) {
      clears++
      await file.setInputFiles([])
      await expect(file).toHaveValue('')
      if (await preview.getAttribute('src') !== src) errors.push('clear')
      assert.equal(await save.isDisabled(), locked)
    }
    if (errors.length) {
      failures.push(id)
      console.log('Mismatch', id, mode, fields[local], fields[remote], errors.join(','))
    }
    if (locked) {
      // A lost commit is superseded by the other login. First verify, then discard.
      if (lost) {
        const read = page.waitForResponse(r => profileGet.test(r.url()))
        await reloadProfile.click()
        assert.equal((await json(await read)).data.save_superseded, true)
        await expect(profile.getByText(/đã lưu nhưng/)).toBeVisible()
      }
      await reloadProfile.click()
      await assertCurrentProfile(remoteName)
    }
    assert.equal(writes, Number(lost || conflict))
    assert.equal(value('name'), remoteName)
    assert.equal('/web/avatar/' + value('avatar'), latest.avatar_url)
  }

  page.on('request', countWrites)
  try {
    for (const test of cases()) {
      writes = 0
      try {
        await runCase(test)
      } catch (error) {
        console.error('Matrix case', test.id, test.mode, fields[test.local], fields[test.remote])
        throw error
      }
      total++
    }
  } finally {
    page.off('request', countWrites)
  }
  console.log('Draft matrix', total - failures.length, '/', total, 'clears', clears)
  assert.equal(total, 62)
  assert.equal(clears, 22)
  assert.deepEqual(intermediateChecks, [32, 33, 35, 36, 58, 59, 61, 62])
  console.log('Intermediate avatars checked', intermediateChecks.length)
  assert.deepEqual(failures, [])
}
