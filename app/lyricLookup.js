const cache = new Map()
const endpoint = 'https://lrclib.net/api/'
const clean = (value) => String(value || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export async function lookupLyrics(track, signal) {
  const { title, artist, album, seconds } = track
  if (!clean(title) || !clean(artist)) return null
  const key = JSON.stringify([clean(title), clean(artist), clean(album), Math.round(seconds) || 0])
  if (cache.has(key)) return cache.get(key)

  const query = new URLSearchParams({ track_name: title, artist_name: artist })
  const exact = Boolean(album && seconds > 0)
  if (exact) {
    query.set('album_name', album)
    query.set('duration', String(Math.round(seconds)))
  }

  async function get(path, params) {
    const response = await fetch(endpoint + path + '?' + params, { credentials: 'omit', signal })
    if (response.status === 404) return null
    if (!response.ok) throw new Error('Servicio de letras no disponible')
    return response.json()
  }
  const matches = (entry) =>
    clean(entry?.trackName) === clean(title) && clean(entry?.artistName) === clean(artist) &&
    (!(seconds > 0) || (entry.duration > 0 && Math.abs(entry.duration - seconds) <= 4))
  const candidate = exact ? await get('get-cached', query) : null
  let match = matches(candidate) && !candidate.instrumental && candidate
  if (!match) {
    const params = new URLSearchParams({ track_name: title, artist_name: artist })
    const results = await get('search', params)
    const found = Array.isArray(results) ? results.filter(matches).filter((entry) => !entry.instrumental) : []
    if (!seconds && !album && found.length > 1) return null
    match = found.find((entry) => clean(entry.albumName) === clean(album)) || found[0]
  }
  const raw = match?.syncedLyrics || match?.plainLyrics || null
  const value = typeof raw === 'string' && raw.length <= 12000 ? raw : null
  if (cache.size >= 60) cache.delete(cache.keys().next().value)
  cache.set(key, value)
  return value
}
