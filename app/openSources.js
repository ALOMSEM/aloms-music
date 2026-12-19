import { archiveMediaUrl } from './netlabelCatalog'

const editable = new Set(['BY', 'BY-SA', 'CC0', 'PDM'])
export function isOpenAudioUrl(href) {
  if (archiveMediaUrl(href, ['mp3'])) return true
  try {
    const url = new URL(href)
    if (url.protocol !== 'https:' || url.port || url.username || url.password) return false
    if (/^prod-\d+\.storage\.jamendo\.com$/.test(url.hostname))
      return (
        url.pathname === '/' &&
        /^\d+$/.test(url.searchParams.get('trackid') || '') &&
        /^mp3[12]$/.test(url.searchParams.get('format') || '')
      )
    return (
      url.hostname === 'upload.wikimedia.org' &&
      url.pathname.startsWith('/wikipedia/commons/') &&
      /\.(?:ogg|oga|opus|mp3|wav|flac)$/i.test(url.pathname)
    )
  } catch {
    return false
  }
}
export const hasOpenCopyLicense = (t) =>
  t?.source === 'openverse' &&
  editable.has(t.licenseName) &&
  /^https:\/\/creativecommons\.org\/(?:licenses|publicdomain)\//.test(t.license || '') &&
  !!t.link &&
  isOpenAudioUrl(t.url)
export const openDownloadAllowed = (t) => t?.downloadable === true && hasOpenCopyLicense(t)
