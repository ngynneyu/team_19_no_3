import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// The PR introducing these manifests has no copy on main to compare against yet.
const initialT4 = [5, 5, 5, 15, 6, 7, 11, 8, 9, 8, 7, 9]
const minimum = {
  t2: { 't2.spec.js': 3 },
  t4: {
    'baseline.spec.js': 2,
    ...Object.fromEntries(initialT4.map((n, i) => [i + 28 + '.spec.js', n])),
  },
}

export function validateManifest(suite, required) {
  for (const [file, count] of Object.entries(minimum[suite]))
    assert(required[file]?.length >= count, file + ' phải có ít nhất ' + count + ' ca')
  for (const [file, titles] of Object.entries(required)) {
    assert(Array.isArray(titles) && titles.length && titles.every((s) => typeof s === 'string' && s.trim()), file)
    assert.equal(new Set(titles).size, titles.length, 'Trùng tên ca trong ' + file)
  }
  return required
}

export function loadRequired(suite) {
  const file = new URL('../' + suite + '/required.json', import.meta.url)
  return validateManifest(suite, JSON.parse(readFileSync(file, 'utf8')))
}

export function requireTitles(actual, required) {
  for (const [file, titles] of Object.entries(required)) {
    const names = actual[file] ?? []
    const found = new Set(names)
    assert.equal(found.size, names.length, 'Trùng tên ca trong ' + file)
    for (const title of titles) assert(found.has(title), file + ' thiếu ca bắt buộc ' + title)
  }
}
