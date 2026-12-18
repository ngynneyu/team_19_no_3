import { parseFragment } from 'parse5'
import { origin } from './contract.js'

const invalid = () => new Error('Sai liên kết kích hoạt')

function htmlLinks(node) {
  if (node.tagName === 'a') {
    const href = node.attrs.find((attr) => attr.name === 'href')?.value || ''
    const label = node.childNodes.map(textContent).join('')
    if (/activate\.php|[?&]token=/i.test(href) || /kích hoạt|activate\.php/i.test(label)) return [href]
  }
  return (node.childNodes || []).flatMap(htmlLinks)
}

function textContent(node) {
  return node.nodeName === '#text' ? node.value : (node.childNodes || []).map(textContent).join('')
}

export function activationUrl({ Text, HTML }) {
  const prefix = origin(8000) + '/user/activate.php?token='
  const parts = []
  if (Text?.trim()) {
    const urls = Text.match(/https?:\/\/[^\s"'<>]+/gi) || []
    parts.push(urls.filter((url) => url.includes('activate.php')))
  }
  if (HTML?.trim()) parts.push(htmlLinks(parseFragment(HTML)))
  // Each supplied part must point to the same destination. Never log the URL.
  const url = parts[0]?.[0]
  if (!url?.startsWith(prefix) || !/^[a-f0-9]{64}$/.test(url.slice(prefix.length))) throw invalid()
  if (parts.some((links) => !links.length || links.some((link) => link !== url))) throw invalid()
  return url
}
