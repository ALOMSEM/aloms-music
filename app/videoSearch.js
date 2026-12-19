import { commonsLicense, mediaText, publicUrl } from './commonsMedia'
import { archiveMediaUrl, netlabelLink, netlabelPage } from './netlabelCatalog'

const endpoint = 'https://commons.wikimedia.org/w/api.php'
const topics =
  /\b(musi[cq]\w*|concert\w*|orchestr\w*|pian\w*|guitar\w*|violin\w*|beethoven|mozart|space\w*|astronom\w*|planet\w*|nasa|moon|rocket\w*|animal\w*|bird\w*|bee\w*|insect\w*|wildlife|natur\w*|geolog\w*|mathemat\w*|physic\w*|chemistr\w*|ocean\w*|train\w*|sport\w*|football|bicycl\w*|skate\w*|bmx|architectur\w*|animat\w*|histori\w*|educati\w*|tutorial\w*|language\w*|museum\w*|volcan\w*|geograph\w*)\b/i
const blocked =
  /\b(nud\w*|porn\w*|erotic\w*|erotik\w*|sexual\w*|erótic\w*|nsfw|gore|blood|graphic content|corpse\w*|execution\w*|abuse|suicide|explicit|adult (?:film|video|act\w*)|av (?:acto\w*|actress\w*|배우))\b|성인물|成人向け|ポルノ/i
export const videoWords = (text) =>
  String(text || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

function mediaUrl(href) {
  const value = typeof href === 'string' && href.startsWith('//') ? 'https:' + href : href
  const url = publicUrl(value, ['upload.wikimedia.org'], '/wikipedia/commons/')
  return url && /\.(webm|mp4)$/i.test(new URL(url).pathname) ? url : ''
}

export function isVideoLink(value) {
  return /^(?:[a-z][a-z\d+.-]*:\/\/|www\.|https?:)/i.test(value.trim())
}

function linkedTitle(value) {
  const page = publicUrl(value, ['commons.wikimedia.org'], '/wiki/')
  const media = publicUrl(value, ['upload.wikimedia.org'], '/wikipedia/commons/')
  try {
    if (page) return decodeURIComponent(new URL(page).pathname.slice('/wiki/'.length))
    if (media) {
      const file = new URL(media).pathname.match(
        /^\/wikipedia\/commons\/(?:transcoded\/)?[a-f0-9]\/[a-f0-9]{2}\/([^/]+)(?:\/[^/]+\.(?:webm|mp4))?$/i,
      )?.[1]
      if (file) return 'File:' + decodeURIComponent(file)
    }
  } catch {
    return ''
  }
  return ''
}

function clip(page) {
  const file = page.videoinfo?.[0]
  if (
    !file ||
    file.badfile ||
    file.filehidden ||
    !(file.width > 0) ||
    !Number.isFinite(file.duration) ||
    file.duration < 1
  )
    return null
  const meta = file.extmetadata
  const license = commonsLicense(meta)
  if (!license || !page.pageid) return null
  const fileTitle = String(page.title || '')
    .replace(/^File:/i, '')
    .replace(/\.[a-z0-9]+$/i, '')
    .replaceAll('_', ' ')
  const tags = videoWords(
    [fileTitle, meta?.Categories?.value, mediaText(meta?.ImageDescription?.value)]
      .filter(Boolean)
      .join(' '),
  )
  if (!fileTitle || !topics.test(tags) || blocked.test(tags)) return null
  const source = publicUrl(file.descriptionurl, ['commons.wikimedia.org'], '/wiki/File:')
  if (!source) return null
  const variants = (file.derivatives || []).filter((item) => item?.width > 0 && mediaUrl(item.src))
  const standard = variants
    .filter((item) => item.height >= 240 && item.height <= 480)
    .sort((a, b) => b.height - a.height)[0]
  const original = mediaUrl(file.url)
  const url = (standard && mediaUrl(standard.src)) || original || mediaUrl(variants[0]?.src)
  if (!url) return null
  return {
    id: 'commons:' + page.pageid,
    title: fileTitle,
    author:
      mediaText(meta?.Artist?.value || meta?.Credit?.value).slice(0, 160) || 'Créditos en la ficha',
    seconds: file.duration,
    poster: publicUrl(
      file.thumburl,
      ['upload.wikimedia.org', 'thumb.wikimedia.org'],
      '/wikipedia/commons/thumb/',
    ),
    source,
    license: license.label,
    licenseUrl: license.href,
    url,
    fileType: new URL(url).pathname.toLowerCase().endsWith('.mp4') ? 'video/mp4' : 'video/webm',
  }
}

const collections = [
  [/^(piano|pianos|pianistas?)$/, 'Videos of pianists'],
  [/^(musica|instrumentos|music|musical instruments)$/, 'Videos of musical instruments'],
  [/^(naturaleza|animales|animals|wildlife)$/, 'Videos of animals'],
  [/^(entomologia|insectos|insects|abejas|bees)$/, 'Videos of insects'],
  [/^(pajaros|aves|birds)$/, 'Videos of birds'],
  [/^(geologia|geology|volcanes)$/, 'Videos of geology'],
  [/^(trenes|ferrocarril|trains|railway)$/, 'Videos of trains'],
]

async function searchCommonsVideos(query, cursor, signal) {
  const q = query
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .slice(0, 140)
  const params = new URLSearchParams({
    action: 'query',
    prop: 'videoinfo',
    viprop: 'url|size|derivatives|extmetadata|badfile',
    viextmetadatafilter: 'License|LicenseShortName|LicenseUrl|Artist|Credit|Categories|ImageDescription',
    viurlwidth: '480',
    format: 'json',
    formatversion: '2',
    origin: '*',
  })
  async function get(request) {
    const response = await fetch(endpoint + '?' + request, {
      credentials: 'omit',
      redirect: 'error',
      signal,
    })
    if (response.status === 429) throw new Error('El catálogo limita las búsquedas temporalmente')
    if (!response.ok) throw new Error('Búsqueda de vídeos no disponible')
    return response.json()
  }
  if (isVideoLink(query)) {
    const title = linkedTitle(query.trim())
    if (!/^File:[^|/\\\x00-\x1f]+\.(?:webm|mp4|ogv|ogg|mov)$/i.test(title))
      return {
        items: [],
        next: null,
        notice: 'Pega el enlace de una ficha de vídeo del catálogo abierto.',
      }
    params.set('titles', title)
    const data = await get(params)
    if (data.error) throw new Error('Búsqueda de vídeos no disponible')
    const item = clip(data.query?.pages?.[0] || {})
    return item
      ? { items: [item], next: null }
      : {
          items: [],
          next: null,
          notice: 'El enlace no contiene un vídeo disponible con una licencia compatible.',
        }
  }
  if (q.length < 2) return { items: [], next: null }
  const topic = collections.find(([pattern]) => pattern.test(videoWords(q)))?.[1]
  async function load(kind, token) {
    const request = new URLSearchParams(params)
    request.set('generator', kind)
    const fields =
      kind === 'categorymembers'
        ? { gcmtitle: 'Category:' + topic, gcmnamespace: '6', gcmtype: 'file', gcmlimit: '14' }
        : kind === 'allpages'
          ? {
              gapprefix: q[0].toLocaleUpperCase() + q.slice(1),
              gapnamespace: '6',
              gapfilterredir: 'nonredirects',
              gaplimit: '24',
            }
          : { gsrsearch: q + ' filetype:video', gsrnamespace: '6', gsroffset: '0', gsrlimit: '14' }
    for (const [name, value] of Object.entries(fields)) request.set(name, value)
    const continuation = {
      search: 'gsroffset',
      categorymembers: 'gcmcontinue',
      allpages: 'gapcontinue',
    }[kind]
    if (token) request.set(continuation, token)
    const data = await get(request)
    if (data.error?.code === 'cirrussearch-too-busy-error' && kind === 'search' && !token)
      return load(topic ? 'categorymembers' : 'allpages')
    if (data.error) throw new Error('Búsqueda de vídeos no disponible')
    const items = (data.query?.pages || [])
      .slice()
      .sort((a, b) => (a.index || 0) - (b.index || 0))
      .map(clip)
      .filter(Boolean)
    const next = data.continue?.[continuation]
    return {
      items,
      next: next != null && next !== token ? { kind, token: next } : null,
      limited: kind !== 'search',
    }
  }
  return load(cursor?.kind || 'search', cursor?.token)
}

export async function searchVideos(query, cursor, signal) {
  if (isVideoLink(query)) {
    const items = await netlabelLink(query.trim(), signal)
    if (items === null) return searchCommonsVideos(query, null, signal)
    return {
      items,
      next: null,
      notice: items.length
        ? ''
        : 'La ficha no contiene un vídeo disponible con una licencia compatible.',
    }
  }
  const requests = Object.entries(cursor || { commons: null, labels: 1 })
  const results = await Promise.allSettled(
    requests.map(([source, offset]) =>
      source === 'commons'
        ? searchCommonsVideos(query, offset, signal)
        : netlabelPage(query, offset, 'movies', signal),
    ),
  )
  if (signal.aborted) throw signal.reason
  const available = results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
  if (!available.length) throw new Error('El catálogo de vídeos no está disponible')
  const next = Object.fromEntries(
    results.flatMap((result, index) =>
      result.status === 'fulfilled' && result.value.next
        ? [[requests[index][0], result.value.next]]
        : [],
    ),
  )
  return {
    items: available.flatMap((page) => page.items),
    next: Object.keys(next).length ? next : null,
    limited: available.length !== requests.length || available.some((page) => page.limited),
  }
}

const maximumVideoBytes = 150 * 1024 * 1024

export async function fetchOpenVideo(item, signal, onProgress) {
  const source = /^commons:\d+$/.test(item.id)
    ? mediaUrl(item.url)
    : archiveMediaUrl(item.url, ['mp4', 'webm'])
  if (!source || item.downloadable === false || !item.licenseUrl)
    throw new Error('La fuente no ofrece una copia guardable.')
  const response = await fetch(source, { credentials: 'omit', redirect: 'error', signal })
  const type = response.headers.get('Content-Type')?.split(';')[0]
  if (response.status !== 200 || !response.body || type !== item.fileType)
    throw new Error('La fuente no devolvió un vídeo completo compatible.')
  const total = Number(response.headers.get('Content-Length'))
  const tooLarge = () => new Error('El vídeo supera los 150 MB por archivo.')
  if (total > maximumVideoBytes) {
    await response.body.cancel()
    throw tooLarge()
  }
  const reader = response.body.getReader()
  const chunks = []
  let bytes = 0
  let reported = -1
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > maximumVideoBytes) {
        await reader.cancel()
        throw tooLarge()
      }
      chunks.push(value)
      const percent = total > 0 ? Math.min(100, Math.floor((bytes / total) * 100)) : null
      if (percent !== reported) {
        reported = percent
        onProgress(percent)
      }
    }
  } finally {
    reader.releaseLock()
  }
  signal.throwIfAborted()
  if (!bytes || (total > 0 && bytes !== total))
    throw new Error('La copia quedó incompleta. Vuelve a intentarlo.')
  const extension = type === 'video/mp4' ? '.mp4' : '.webm'
  return new File(chunks, item.title + extension, { type })
}
