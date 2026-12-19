import { commonsLicense, mediaText, publicUrl } from './commonsMedia'

const archive = 'https://archive.org'
const archiveHost = /^(?:ia|dn)\d+(?:\.us)?\.archive\.org$/i
const identifier = /^[a-z0-9][a-z0-9._-]{0,99}$/i
const restricted =
  /\b(mature|explicit|nsfw|porn\w*|erotic\w*|nudity|hentai|gore|graphic violence|suicide|striptease|fuck\w*|adult (?:film|video)|preview|snippet|excerpt|fragmento|muestra|dvd menu)\b/i
const values = (value) => [value].flat().filter((item) => typeof item === 'string' && item.trim())

function musicLicense(href) {
  const open = commonsLicense({ LicenseUrl: { value: href } })
  if (open) return { ...open, copy: true }
  const url = publicUrl(href.replace(/^http:/, 'https:'), ['creativecommons.org'], '/licenses/')
  const parts =
    url &&
    new URL(url).pathname.match(
      /^\/licenses\/(by-nc|by-nc-sa|by-nd|by-nc-nd)\/(1\.0|2\.0|2\.5|3\.0|4\.0)(?:\/[a-z]{2})?\/?$/i,
    )
  if (!parts) return null
  const code = parts[1].toUpperCase()
  return { href: url, code, label: 'CC ' + code + ' ' + parts[2], copy: false }
}

export function archiveMediaUrl(value, extension) {
  try {
    const url = new URL(value)
    if (!archiveHost.test(url.hostname) || url.search || url.hash) return ''
    const name = decodeURIComponent(url.pathname)
    const match = name.match(/^\/\d+\/items\/([a-z0-9][a-z0-9._-]{0,99})\/([^/\\]+)\.([a-z0-9]+)$/i)
    if (!match || !extension.includes(match[3].toLowerCase())) return ''
    return publicUrl(value, [url.hostname])
  } catch {
    return ''
  }
}

function seconds(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return 0
  const amounts = String(value).split(':').map(Number)
  return amounts.every(Number.isFinite)
    ? Math.round(amounts.reduce((sum, part) => sum * 60 + part, 0))
    : 0
}

async function json(url, signal) {
  const response = await fetch(url, { credentials: 'omit', redirect: 'error', signal })
  if (!response.ok) throw new Error('El catálogo de música independiente no está disponible')
  return response.json()
}

async function itemFiles(id, medium, signal) {
  const record = await json(archive + '/metadata/' + id, signal)
  const metadata = record.metadata
  if (
    !metadata ||
    metadata.identifier !== id ||
    metadata.mediatype !== medium ||
    !values(metadata.collection).includes('netlabels') ||
    record.is_dark ||
    metadata['access-restricted-item'] === true ||
    metadata['access-restricted-item'] === 'true'
  )
    return []
  const license = values(metadata.licenseurl).map(musicLicense).find(Boolean)
  if (
    !license ||
    restricted.test(values([metadata.title, metadata.subject, metadata.description].flat(2)).join(' '))
  )
    return []
  const server = [record.server, record.d1, record.d2].find((host) => archiveHost.test(host || ''))
  if (!server || !/^\/\d+\/items\//.test(record.dir || '') || record.dir.split('/').at(-1) !== id)
    return []
  const isAudio = medium === 'audio'
  const extensions = isAudio ? ['mp3'] : ['mp4', 'webm']
  const album = mediaText(metadata.title).slice(0, 180)
  const source = archive + '/details/' + id
  const artist = mediaText(values(metadata.creator).join(', ')).slice(0, 140)
  const output = new Map()
  for (const file of Array.isArray(record.files) ? record.files : []) {
    if (
      typeof file.name !== 'string' ||
      /[/\\]/.test(file.name) ||
      file.private === true ||
      file.private === 'true'
    )
      continue
    const url = archiveMediaUrl(
      'https://' + server + record.dir + '/' + encodeURIComponent(file.name),
      extensions,
    )
    const duration = seconds(file.length || file.duration)
    const title = mediaText(file.title || (isAudio ? file.name.replace(/\.mp3$/i, '') : album))
      .replace(/^\d{1,3}\s*[-_.]\s*/, '')
      .replaceAll('_', ' ')
      .slice(0, 180)
    if (!url || !title || duration < 1 || restricted.test(file.name + ' ' + title)) continue
    const key = (file.original || file.name).replace(/\.[^.]+$/, '').toLowerCase()
    if (output.has(key)) continue
    const identity = 'ia:' + id + ':' + encodeURIComponent(key)
    if (identity.length > 256) continue
    const shared = { id: identity, title, seconds: duration, url, provider: 'netlabels' }
    output.set(
      key,
      isAudio
        ? {
            ...shared,
            source: 'openverse',
            artist: mediaText(file.creator).slice(0, 140) || artist || 'Artista desconocido',
            album,
            link: source,
            license: license.href,
            licenseName: license.code,
            format: 'MP3',
            audioFormat: { codec: 'MP3', lossless: false },
            downloadable: license.copy,
          }
        : {
            ...shared,
            author: artist || 'Créditos en la ficha',
            source,
            license: license.label,
            licenseUrl: license.href,
            fileType: /\.mp4$/i.test(file.name) ? 'video/mp4' : 'video/webm',
            downloadable: license.copy,
          },
    )
  }
  return [...output.values()]
}

export async function netlabelPage(q, page, medium, signal) {
  const terms = q.match(/[\p{L}\p{N}]+/gu)?.slice(0, 8) || []
  if (!terms.length) return { items: [], next: null }
  const offset = page || 1
  const filters = terms.map(
    (term) =>
      '(title:"' +
      term +
      '" OR creator:"' +
      term +
      '" OR subject:"' +
      term +
      '" OR description:"' +
      term +
      '")',
  )
  const params = new URLSearchParams({
    q: ['collection:netlabels', 'mediatype:' + medium, 'licenseurl:[* TO *]', ...filters].join(' AND '),
    'fl[]': 'identifier',
    rows: '6',
    page: String(offset),
    output: 'json',
  })
  const data = await json(archive + '/advancedsearch.php?' + params, signal)
  if (!Array.isArray(data.response?.docs)) throw new Error('Respuesta de catálogo no válida')
  const ids = data.response.docs
    .map((entry) => entry.identifier)
    .filter((id) => identifier.test(id || ''))
  const results = await Promise.allSettled(ids.map((id) => itemFiles(id, medium, signal)))
  const available = results.filter((result) => result.status === 'fulfilled')
  if (signal.aborted) throw signal.reason
  if (ids.length && !available.length)
    throw new Error('Las fichas de música independiente no están disponibles')
  return {
    items: available.flatMap((result) => result.value),
    next: offset * 6 < data.response.numFound ? offset + 1 : null,
    limited: available.length !== ids.length,
  }
}

export async function netlabelLink(value, signal) {
  const url = publicUrl(value, ['archive.org'], '/details/')
  if (!url) return null
  const id = new URL(url).pathname.match(/^\/details\/([^/]+)\/?$/)?.[1]
  return identifier.test(id || '') ? itemFiles(id, 'movies', signal) : []
}
