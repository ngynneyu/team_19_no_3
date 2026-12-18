import { origin } from './contract.js'

export function activationUrl(text) {
  const prefix = origin(8000) + '/user/activate.php?token='
  const links = text.match(/https?:\/\/[^\s"'<>]+/gi) || []
  const url = links.find((link) => link.includes('activate.php'))
  if (!url?.startsWith(prefix) || !/^[a-f0-9]{64}$/.test(url.slice(prefix.length)))
    throw Error('Sai liên kết kích hoạt')
  return url
}
