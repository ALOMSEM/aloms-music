import { isOpenAudioUrl, hasOpenCopyLicense } from './openSources'
import { starterMusic } from './openSeed'
import { matches, normalize } from './catalog'
import { commonsLicense, mediaText } from './commonsMedia'
import { netlabelPage } from './netlabelCatalog'
import { publicMusicPage } from './publicStreaming'

function address(value, allowed) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      allowed(url.hostname)
      ? url.href
      : ''
  } catch {
    return ''
  }
}
const ccHost = (host) => host === 'creativecommons.org'

let cooldown = Number(sessionStorage.getItem('aloms-open-cooldown')) || 0
const recent = new Map()
async function indexedPage(q, page, signal, copiesOnly) {
  const params = new URLSearchParams({
    q: q || 'music',
    page: page || 1,
    page_size: 20,
    category: 'music',
    source: 'jamendo,wikimedia_audio',
    mature: 'false',
  })
  if (copiesOnly) params.set('license', 'by,by-sa,cc0,pdm')
  const response = await fetch('https://api.openverse.org/v1/audio/?' + params, {
    signal: signal || AbortSignal.timeout(10500),
  })
  if (response.status === 429) {
    const header = response.headers.get('Retry-After')
    const wait = header && /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now()
    cooldown = Date.now() + (Number.isFinite(wait) ? Math.max(1000, wait) : 180000)
    try {
      sessionStorage.setItem('aloms-open-cooldown', String(cooldown))
    } catch {}
  }
  if (!response.ok) throw Error('El catálogo abierto no está disponible')
  const data = await response.json()
  const items = (data.results || []).flatMap((item) => {
    const url = item.url
    const format = /\.flac$/i.test(url)
      ? 'FLAC'
      : /\.wav$/i.test(url)
        ? 'WAV'
        : /\.(oga|ogg|opus)$/i.test(url)
          ? 'OGG'
          : 'MP3'
    const license = address(item.license_url, ccHost)
    if (
      !isOpenAudioUrl(url) ||
      !license ||
      !['jamendo', 'wikimedia_audio'].includes(item.source) ||
      item.mature ||
      !item.title ||
      /\b(preview|snippet|excerpt|extrait|fragmento|muestra)\b/i.test(item.title) ||
      !Number.isFinite(item.duration) ||
      item.duration < 1000
    )
      return []
    const recording = {
      id: 'ov' + item.id,
      source: 'openverse',
      title: item.title,
      artist: item.creator || 'Artista desconocido',
      album: item.audio_set?.title || '',
      art: address(item.thumbnail, (host) => host === 'api.openverse.org'),
      url,
      link: address(item.foreign_landing_url, (host) =>
        ['www.jamendo.com', 'commons.wikimedia.org'].includes(host),
      ),
      creatorLink: address(item.creator_url, (host) =>
        ['www.jamendo.com', 'commons.wikimedia.org'].includes(host),
      ),
      provider: item.source,
      license,
      licenseName: String(item.license || '').toUpperCase(),
      seconds: Math.round(item.duration / 1000),
      format,
      audioFormat: {
        codec: format,
        hz: Math.max(0, Number(item.sample_rate) || 0),
        kbps: Math.round((Number(item.bit_rate) || 0) / 1000),
        lossless: format === 'FLAC' || format === 'WAV',
      },
    }
    recording.variants = Object.values(item.alt_files || {})
      .filter((f) => f && isOpenAudioUrl(f.url))
      .map((f) => ({
        url: f.url,
        lossless: /\.(flac|wav)$/i.test(f.url),
        kbps: Math.round((Number(f.bit_rate) || 0) / 1000),
      }))
    recording.downloadable = hasOpenCopyLicense(recording)
    return copiesOnly && !recording.downloadable ? [] : [recording]
  })
  return { items, next: data.page < data.page_count ? data.page + 1 : null }
}

async function commonsPage(q, page, signal) {
  const clean = q
    .replace(/[\x00-\x1f"{}:*]/g, ' ')
    .slice(0, 160)
    .trim()
  if (!clean) return { items: [], next: null }
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrnamespace: '6',
    gsrlimit: '16',
    gsroffset: String((page - 1) * 16),
    gsrsearch: clean.replace(/[^\p{L}\p{N}]+/gu, ' ') + ' filetype:audio',
    prop: 'videoinfo',
    viprop: 'url|mime|size|extmetadata',
    viextmetadatafilter: 'License|LicenseShortName|LicenseUrl|Artist|Credit|Categories|ImageDescription',
    format: 'json',
    formatversion: '2',
    origin: '*',
  })
  const response = await fetch('https://commons.wikimedia.org/w/api.php?' + params, { signal })
  if (!response.ok) throw Error('La búsqueda de archivos no respondió')
  const data = await response.json()
  if (data.error) throw Error('La búsqueda de archivos no está disponible')
  const found = (data.query?.pages || [])
    .slice()
    .sort((a, b) => (a.index || 0) - (b.index || 0))
    .flatMap((entry) => {
      const f = entry.videoinfo?.[0]
      const meta = f?.extmetadata || {}
      const rights = commonsLicense(meta)
      const licenseName = rights?.code
      const license = rights?.href
      const link = address(f?.descriptionurl, (host) => host === 'commons.wikimedia.org')
      const title = String(entry.title || '')
        .replace(/^File:/i, '')
        .replace(/\.[a-z]+$/i, '')
        .replaceAll('_', ' ')
      const categories = meta.Categories?.value || ''
      if (
        !isOpenAudioUrl(f?.url) ||
        !license ||
        !licenseName ||
        !link ||
        !Number.isFinite(f.duration) ||
        f.duration < 40 ||
        /\b(pronunciation|sound effect|interview|speech|podcast|audiobook|preview|snippet|excerpt|extrait|fragmento|muestra)\b/i.test(
          title,
        ) ||
        !/music|música|song|chanson|canción|piano|sonata|symphony|sinfonía|jazz|guitar|violin|opera|orchestra|cantata|reggae|hip hop|rap|folk|tango|salsa|rock/i.test(
          title + ' ' + categories + ' ' + mediaText(meta.ImageDescription?.value),
        )
      )
        return []
      const path = new URL(f.url).pathname
      const format = /\.(flac|wav|mp3)$/i.test(path) ? path.split('.').at(-1).toUpperCase() : 'OGG'
      const t = {
        id: 'ov00000000-0000-4000-8001-' + String(entry.pageid).padStart(12, '0'),
        title,
        source: 'openverse',
        provider: 'wikimedia_audio',
        seconds: Math.round(f.duration),
        url: f.url,
        link,
        license,
        licenseName,
        album: '',
        artist:
          mediaText(meta.Artist?.value || meta.Credit?.value).slice(0, 180) ||
          'Intérprete citado en la ficha',
        format,
        audioFormat: { codec: format, lossless: format === 'FLAC' || format === 'WAV' },
      }
      t.downloadable = hasOpenCopyLicense(t)
      return [t]
    })
  return { items: found, next: data.continue?.gsroffset != null ? page + 1 : null }
}

export async function openPage(q, cursor, signal, copiesOnly = false) {
  const first = !cursor || cursor === 1
  const pages = first ? { index: 1, commons: 1, labels: 1, streaming: 0 } : cursor
  const key = JSON.stringify([normalize(q), pages, copiesOnly])
  const hit = recent.get(key)
  if (hit && Date.now() - hit.time < 300000) return hit.result
  const deadline = AbortSignal.timeout(10500)
  const request = signal && AbortSignal.any ? AbortSignal.any([signal, deadline]) : signal || deadline
  const fallback = first
    ? starterMusic.filter((t) => !q || matches([t.title, t.artist, t.album, t.tags].join(' '), q))
    : []
  const sources = Object.entries(pages).filter(([type]) =>
    type === 'index' || (q && (type !== 'streaming' || !copiesOnly)),
  )
  const results = await Promise.allSettled(
    sources.map(([type, page]) => {
      if (type === 'commons') return commonsPage(q, page, request)
      if (type === 'labels') return netlabelPage(q, page, request)
      if (type === 'streaming') return publicMusicPage(q, page, request)
      return cooldown <= Date.now()
        ? indexedPage(q, page, request, copiesOnly)
        : Promise.reject(Error('Catálogo ocupado'))
    }),
  )
  if (request.aborted && signal?.aborted) throw signal.reason
  const valid = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
  const tracks = [...valid.flatMap((r) => r.items), ...fallback]
  const identity = (track) =>
    track.provider === 'wikimedia_audio' || track.link?.startsWith('https://commons.wikimedia.org/')
      ? track.url.split('?')[0]
      : track.url
  const items = Array.from(new Map(tracks.reverse().map((t) => [identity(t), t])).values())
    .reverse()
    .filter((t) => !copiesOnly || t.downloadable)
  if (!items.length && !valid.length) throw Error('La búsqueda no está disponible')
  const next = Object.fromEntries(
    results.flatMap((result, index) =>
      result.status === 'fulfilled' && result.value.next ? [[sources[index][0], result.value.next]] : [],
    ),
  )
  const result = {
    items,
    partial: valid.length < sources.length || valid.some((page) => page.limited),
    next: Object.keys(next).length ? next : null,
  }
  if (!result.partial) {
    if (recent.size > 44) recent.delete(recent.keys().next().value)
    recent.set(key, { time: Date.now(), result })
  }
  return result
}

export async function openMix(query, limit = 20) {
  return (await openPage(query, 1)).items.slice(0, limit)
}

export function groupOpenTracks(tracks) {
  const artists = new Map(),
    albums = new Map()
  for (const t of tracks) {
    const who = normalize(t.artist)
    const group = { source: 'openverse', artist: t.artist, art: t.art }
    if (who && t.artist !== 'Artista desconocido') {
      if (!artists.has(who))
        artists.set(who, {
          ...group,
          key: 'ov-artist:' + who,
          title: t.artist,
          type: 'Artista',
          artist: 'Catálogo abierto',
          ids: [],
        })
      artists.get(who).ids.push(t.id)
    }
    if (t.album) {
      const key = 'ov-album:' + who + '|' + normalize(t.album)
      if (!albums.has(key)) albums.set(key, { ...group, key, title: t.album, type: 'Álbum', ids: [] })
      albums.get(key).ids.push(t.id)
    }
  }
  return { artists: [...artists.values()], albums: [...albums.values()] }
}
export function audioVariant(track, prefs) {
  if (!prefs.dataSaver && prefs.preferOriginal && !prefs.losslessPreference) return track.url
  const alternatives = (track.variants || []).filter((f) => isOpenAudioUrl(f.url))
  if (prefs.losslessPreference && prefs.preferOriginal && !prefs.dataSaver)
    return track.audioFormat?.lossless
      ? track.url
      : alternatives.find((f) => f.lossless)?.url || track.url
  const known = alternatives.filter((f) => !f.lossless && f.kbps > 0)
  return known.sort((a, b) => a.kbps - b.kbps)[0]?.url || track.url
}
