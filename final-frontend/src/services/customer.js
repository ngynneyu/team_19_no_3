export function facebookLink(value) {
  return typeof value === 'string' && /^https:\/\/(facebook\.com|www\.facebook\.com|fb\.com)\//.test(value)
    ? value : null
}
