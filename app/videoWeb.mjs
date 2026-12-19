const origin = 'https://www.youtube.com'
const videoHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'])
const videoId = /^[a-zA-Z0-9_-]{11}$/

export function videoWebTarget(value) {
  const text = value.trim().slice(0, 500)
  if (!text) return null
  const bareLink = /^(?:(?:www|m|music)\.)?youtube\.com\/|^youtu\.be\//i.test(text)
  if (!bareLink && !/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) {
    const url = new URL('/results', origin)
    url.searchParams.set('search_query', text)
    return { url: url.href }
  }

  try {
    const link = new URL(bareLink ? 'https://' + text : text)
    if (link.protocol !== 'https:' || link.username || link.password || link.port) return null
    const id =
      link.hostname === 'youtu.be'
        ? link.pathname.slice(1)
        : videoHosts.has(link.hostname)
          ? link.pathname === '/watch'
            ? link.searchParams.get('v')
            : link.pathname.match(/^\/(?:shorts|live)\/([a-zA-Z0-9_-]{11})\/?$/)?.[1]
          : null
    if (!videoId.test(id || '')) return null
    return { url: origin + '/watch?v=' + id, direct: true }
  } catch {
    return null
  }
}
