import { commonsLicense, mediaText, publicUrl } from './commonsMedia'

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
    [fileTitle, meta?.Categories?.value, mediaText(meta?.ImageDescription?.value)].filter(Boolean).join(' '),
  )
  if (!fileTitle || !topics.test(tags) || blocked.test(tags)) return null
  const source = publicUrl(file.descriptionurl, ['commons.wikimedia.org'], '/wiki/File:')
  if (!source) return null
  const variants = (file.derivatives || []).filter((item) => item?.width > 0 && mediaUrl(item.src))
  const standard = variants
    .filter((item) => item.height >= 240 && item.height <= 480)
    .sort((a, b) => b.height - a.height)[0]
  const original = mediaUrl(file.url)
  const url = standard ? mediaUrl(standard.src) : original
  if (!url) return null
  return {
    id: 'commons:' + page.pageid,
    title: fileTitle,
    author: mediaText(meta?.Artist?.value || meta?.Credit?.value).slice(0, 160) || 'Créditos en la ficha',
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

export async function searchVideos(query, cursor, signal) {
  const q = query
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .slice(0, 140)
  if (q.length < 2) return { items: [], next: null }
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
    const continuation = { search: 'gsroffset', categorymembers: 'gcmcontinue', allpages: 'gapcontinue' }[
      kind
    ]
    if (token) request.set(continuation, token)
    const response = await fetch(endpoint + '?' + request, { credentials: 'omit', signal })
    if (response.status === 429) throw new Error('El catálogo limita las búsquedas temporalmente')
    if (!response.ok) throw new Error('Búsqueda de vídeos no disponible')
    const data = await response.json()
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
