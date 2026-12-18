import { execFileSync } from 'node:child_process'
import { readFileSync, appendFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { Lexer } from 'marked'
import { loadRequired, requireTitles } from '../ci/required.js'

const cv = [28, 29, 30, 31, 32, 33, 36, 38, 34, 35, 37, 39]
const registry = 'tests/t4/enabled.txt'
const outside = /^[ \t]*Ngoài T4:(.*)$/i

// Only visible prose declares scope. Code, HTML comments and quoted examples
// must not select a suite or excuse a missing declaration.
function prose(tokens) {
  return tokens.map((token) => {
    if (token.type === 'table')
      return [token.header, ...token.rows].flat().map((cell) => prose(cell.tokens)).join('\n') + '\n'
    if (token.type === 'html' && !token.block) return token.raw.replace(/[^\n]/g, ' ')
    if (['codespan', 'image'].includes(token.type)) return ' … '
    if (['code', 'html', 'blockquote'].includes(token.type)) return '\n'
    if (token.type === 'list') return token.items.map((item) => prose(item.tokens)).join('\n')
    if (token.tokens) return prose(token.tokens) + (['heading', 'paragraph'].includes(token.type) ? '\n' : '')
    return token.text ?? token.raw
  }).join('')
}
const bodyLines = (pr) => prose(Lexer.lex(pr.body || '')).split('\n')

export function parse(text) {
  const ids = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s && !s.startsWith('#'))
  assert(
    ids.every((s) => cv.some((id) => String(id) === s)),
    'Chỉ nhận số issue 28–39, mỗi dòng một số',
  )
  assert.equal(new Set(ids).size, ids.length, 'Issue lặp')
  return ids.map(Number)
}

export function select(pr = {}, enabled = [], previous = []) {
  assert(
    previous.every((id) => enabled.includes(id)),
    'Không được gỡ test đã bật trên nhánh gốc',
  )
  const ids = new Set(enabled)
  const branch = pr.head?.ref || ''
  const title = prose(Lexer.lexInline(pr.title || '')).trim()
  const text = [title, ...bodyLines(pr).filter((line) => !outside.test(line))]
    .join('\n')
    .replace(/https:\/\/github\.com\/ngynneyu\/team_19_no_3\/issues\/(\d+)/gi, '#$1')
  for (const [, code] of (branch + '\n' + title).matchAll(/\bCV-T4-(0[1-9]|1[012])\b/gi))
    ids.add(cv[Number(code) - 1])
  for (const [, list] of text.matchAll(
    /\b(?:close[sd]?|fix(?:es|ed)?|resolve[sd]?|refs?|t4)[ \t]*:?[ \t]*(#\d+(?:[ \t]*(?:(?:,|&|và|and)[ \t]*)?#\d+)*)/gi,
  )) {
    for (const n of list.match(/\d+/g)) if (cv.includes(Number(n))) ids.add(Number(n))
  }
  const leading = title.match(/^\[?#?(2[89]|3\d)(?=$|[\]\s:–—-])/)
  const feature = branch.match(/^(?:feature|fix)\/(?:issue-)?(2[89]|3\d)(?!\d)/)
  if (leading) ids.add(Number(leading[1]))
  if (feature) ids.add(Number(feature[1]))
  return [...ids].sort((a, b) => a - b)
}

export function requireScope(pr, files, added) {
  if (!pr || added || select(pr).length) return
  const app = files.some(
    (path) =>
      /^(final-api\/(app|user|web)\/|final-frontend\/(src\/|[^/]+\.html$)|database\/)/.test(path) &&
      !path.endsWith('.md'),
  )
  if (app && !bodyLines(pr).some((line) => line.match(outside)?.[1].trim()))
    throw Error('Thiếu issue T4. Ghi Refs #<số> hoặc một dòng Ngoài T4: <lý do> cho thay đổi khác.')
}

if (import.meta.main) {
  const event = process.env.GITHUB_EVENT_PATH ? JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH)) : {}
  const base =
    event.pull_request?.base.sha ?? (process.env.GITHUB_EVENT_NAME === 'push' ? event.before : null)
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
  let prior = []
  if (base && !/^0+$/.test(base)) {
    assert(/^[a-f0-9]{40}$/.test(base))
    if (git('ls-tree', '--name-only', base, '--', registry).trim())
      prior = parse(git('show', base + ':' + registry))
    for (const suite of ['t2', 't4']) {
      const file = 'tests/' + suite + '/required.json'
      if (git('ls-tree', '--name-only', base, '--', file).trim())
        requireTitles(loadRequired(suite), JSON.parse(git('show', base + ':' + file)))
    }
  }
  const enabled = parse(readFileSync(registry, 'utf8'))
  if (event.pull_request)
    requireScope(
      event.pull_request,
      git('diff', '--no-renames', '--name-only', '-z', base, 'HEAD').split('\0'),
      enabled.some((id) => !prior.includes(id)),
    )
  const selected = select(event.pull_request, enabled, prior)
  const missing = selected.filter((id) => !enabled.includes(id))
  const summary =
    'T4 đang chạy: ' +
    (selected.join(', ') || 'chỉ kiểm tra hạ tầng') +
    '\n\nChờ triển khai: ' +
    (cv.filter((id) => !selected.includes(id)).join(', ') || 'không còn')
  console.log(summary)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n')
  if (missing.length)
    console.error('::error::Thêm vào tests/t4/enabled.txt để giữ sau merge: ' + missing.join(', '))
  if (process.env.GITHUB_ENV)
    appendFileSync(
      process.env.GITHUB_ENV,
      'T4_IDS=' + selected.join(',') + '\nT4_MISSING=' + missing.join(',') + '\n',
    )
}
