import { norm, spotifyUrl, spotifyInfo } from './library'
const root = location.hostname === '127.0.0.1' ? '/dz/' : 'https://catalog.aloms.invalid/'
const cache = new Map()
async function get(path, params = {}, signal) {
  const key = path + '?' + new URLSearchParams(params)
  const hit = cache.get(key)
  if (hit && Date.now() - hit.time < 120000) return hit.data
  const response = await fetch(root + key, {
    signal: signal || AbortSignal.timeout(14000),
    credentials: 'omit',
  })
  if (!response.ok) throw Error('No se pudo consultar la ficha')
  const data = await response.json()
  if (data.error) throw Error('El catálogo no respondió a esta búsqueda')
  if (cache.size >= 64) cache.delete(cache.keys().next().value)
  cache.set(key, { data, time: Date.now() })
  return data
}
const cover = (x) => x?.cover_medium || x?.picture_medium || x?.cover || x?.picture || ''
const kind = { artist: 'Artista', playlist: 'Playlist', album: 'Álbum' }
export function performer(id, name, art = '', source = 'deezer') {
  return {
    source,
    id,
    title: name,
    art,
    key: source + 'artist' + id,
    type: 'Artista',
    artist: source === 'deezer' ? 'Referencia musical' : 'Música independiente',
  }
}
function group(x, type) {
  if (type === 'artist')
    return {
      ...performer(x.id, x.name, cover(x)),
      artist: x.nb_fan
        ? 'Referencia · ' + new Intl.NumberFormat('es', { notation: 'compact' }).format(x.nb_fan) + ' fans'
        : 'Referencia musical',
    }
  return {
    id: x.id,
    key: 'dz' + type + x.id,
    type: kind[type],
    title: x.title,
    artist: x.artist?.name || x.user?.name || x.creator?.name || 'Referencia musical',
    performer: x.artist?.id,
    art: cover(x),
    count: x.nb_tracks,
    source: 'deezer',
    year: x.release_date?.slice(0, 4),
  }
}
function track(x, album) {
  const parent = album || x.album
  const artist = x.artist || parent?.artist
  return {
    source: 'deezer',
    id: 'dz' + x.id,
    title: x.title,
    artist: artist?.name || 'Referencia musical',
    performer: artist?.id,
    album: parent?.title || '',
    albumId: parent?.id,
    art: cover(parent),
    seconds: x.duration,
    number: x.track_position,
    explicit: !!x.explicit_lyrics,
    link: 'https://www.deezer.com/track/' + x.id,
    url: x.preview || '',
    fetched: Date.now(),
    preview: !!x.preview,
  }
}
export async function freshPreview(song) {
  if (song.url && Date.now() - song.fetched < 180000) return song.url
  return (await get('track/' + song.id.slice(2))).preview
}
export function normalize(text) {
  return norm(text)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}
export function matches(text, query) {
  const words = normalize(text).split(' ')
  return normalize(query)
    .split(' ')
    .every((term) => words.some((w) => w.startsWith(term)) || words.join(' ').includes(term))
}
export function rank(items, q) {
  const needle = normalize(q)
  const scores = items.map((item, index) => {
    const title = normalize(item.title),
      artist = normalize(item.artist)
    let score = 0
    if (title === needle) score += 90
    if (artist === needle) score += 70
    if (title.startsWith(needle)) score += 10
    if (matches(title + ' ' + artist, needle)) score += 28
    const version = title.match(/\b(remix|karaoke|cover|sped up|instrumental|slowed|tribute)\b/)
    if (version && !needle.includes(version[0])) score -= 14
    return { item, score: score - index * 0.65 }
  })
  return scores.sort((a, b) => b.score - a.score).map((x) => x.item)
}
const limits = { track: 40, artist: 14, album: 18, playlist: 12 }
export async function dzPage(q, type, offset, signal) {
  const limit = limits[type]
  const response = await get('search/' + type, { q, limit, index: offset }, signal)
  const batch = response.data || []
  const items = batch.map((x) => {
    if (type !== 'track') return group(x, type)
    return { ...track(x), url: '', preview: false }
  })
  return {
    items: rank(items, q),
    next: batch.length && offset + batch.length < response.total ? offset + batch.length : null,
  }
}
export async function discography(id, offset = 0) {
  const data = await get('artist/' + id + '/albums', { limit: 60, index: offset })
  return {
    albums: data.data.map((x) => group(x, 'album')),
    next: offset + data.data.length < data.total ? offset + data.data.length : null,
  }
}
export async function artistProfile(id) {
  const [details, top, albums] = await Promise.all([
    get('artist/' + id),
    get('artist/' + id + '/top', { limit: 100 }),
    discography(id).catch(() => ({ albums: [], next: null })),
  ])
  return { ...albums, profile: group(details, 'artist'), songs: top.data.map((x) => track(x)) }
}
export async function groupTracks(a, offset = 0) {
  const type = a.type === 'Álbum' ? 'album' : 'playlist'
  const [meta, result] = await Promise.all([
    type === 'album' ? get('album/' + a.id) : null,
    get(type + '/' + a.id + '/tracks', { limit: 100, index: offset }),
  ])
  const songs = result.data.map((t) => track(t, meta))
  return {
    songs,
    next:
      result.data.length && offset + result.data.length < result.total ? offset + result.data.length : null,
  }
}
export async function catalogItem(type, id) {
  const x = await get(type + '/' + id)
  return type === 'track' ? track(x) : group(x, type)
}
export function detectLinks(text) {
  const urls =
    text.match(/(?:spotify:(?:artist|track|playlist|album):[a-zA-Z0-9]{22}|https?:\/\/[^\s,;<>"']+)/gi) || []
  return [...new Set(urls.map((url) => url.replace(/[.)\]]+$/, '')))]
}
export function selectedVideo(value) {
  try {
    const url = new URL(value.trim())
    if (
      !['www.youtube.com', 'youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(
        url.hostname,
      )
    )
      return
    const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) : url.searchParams.get('v')
    if (/^[a-zA-Z0-9_-]{11}$/.test(id))
      return { video: id, site: url.hostname === 'music.youtube.com' ? 'music' : 'youtube' }
  } catch {
    return
  }
}
export async function youtubeTrack(version, fallback) {
  const { video, site } = version
  const link = 'https://www.youtube.com/watch?v=' + video
  const item = {
    id: 'yt' + video,
    video,
    site,
    source: 'youtube',
    link,
    art: 'https://i.ytimg.com/vi/' + video + '/mqdefault.jpg',
    seconds: 0,
  }
  try {
    const response = await fetch(
      'https://www.youtube.com/oembed?' + new URLSearchParams({ url: link, format: 'json' }),
      { signal: AbortSignal.timeout(7000) },
    )
    if (!response.ok) throw Error('Enlace no disponible')
    const info = await response.json()
    return { ...item, title: info.title, artist: info.author_name || 'YouTube' }
  } catch (error) {
    if (fallback) return { ...item, title: fallback, artist: 'YouTube' }
    throw error
  }
}
export async function importLink(link) {
  const version = selectedVideo(link)
  if (version) return youtubeTrack(version)
  const spotify = spotifyUrl(link)
  if (spotify) return { ...(await spotifyInfo(spotify)), source: 'spotify' }
  const u = new URL(link)
  if (u.protocol !== 'https:') throw Error('Enlace no seguro')
  if (u.hostname === 'audius.co')
    return {
      source: 'reference',
      id: u.href,
      url: u.href,
      title: decodeURIComponent(u.pathname.split('/').filter(Boolean).at(-1) || 'Enlace musical').replaceAll(
        '-',
        ' ',
      ),
      type: 'track',
    }
  if (/^(www\.)?deezer\.com$/.test(u.hostname)) {
    const info = u.pathname.match(/^\/(?:[a-z]{2}\/)?(album|track|artist|playlist)\/(\d+)/)
    if (info) return catalogItem(info[1], info[2])
  }
  throw Error('Enlace no reconocido')
}
