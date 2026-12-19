export function publicUrl(raw, hosts, pathPrefix = '/') {
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      hosts.includes(url.hostname) &&
      url.pathname.startsWith(pathPrefix)
      ? url.href
      : ''
  } catch {
    return ''
  }
}

export function mediaText(raw) {
  const decoded = document.createElement('textarea')
  decoded.innerHTML = String(raw || '')
    .slice(0, 4000)
    .replace(/<[^>]*>/g, ' ')
  return decoded.value.replace(/\s+/g, ' ').trim()
}

export function commonsLicense(meta) {
  const href = publicUrl(String(meta?.LicenseUrl?.value || '').replace(/^http:/, 'https:'), [
    'creativecommons.org',
  ])
  const path = href ? new URL(href).pathname : ''
  const match = path.match(
    /^\/(?:licenses\/(by|by-sa)|publicdomain\/(zero|mark))\/(1\.0|2\.0|2\.5|3\.0|4\.0)(?:\/deed\.[a-z-]+)?\/?$/i,
  )
  if (match) {
    const code = { by: 'BY', 'by-sa': 'BY-SA', zero: 'CC0', mark: 'PDM' }[match[1] || match[2]]
    return {
      code,
      href,
      label: code === 'PDM' ? 'Dominio público' : code === 'CC0' ? 'CC0' : 'CC ' + code + ' ' + match[3],
    }
  }
  const short = String(meta?.LicenseShortName?.value || '').toLowerCase()
  if (!href && (short === 'public domain' || /^public[- ]domain$/.test(meta?.License?.value || '')))
    return {
      code: 'PDM',
      href: 'https://creativecommons.org/publicdomain/mark/1.0/',
      label: 'Dominio público',
    }
  return null
}
