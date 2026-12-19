import { mediaText } from './commonsMedia'

const api = 'https://api.audius.co/v1'
const website = 'https://audius.co'
const trackId = /^[a-z0-9]{1,32}$/i
const pageSize = 24
const exclude =
  /\b(preview|snippet|teaser|excerpt|fragmento|muestra|explicit|nsfw|porn\w*|erotic\w*|gore|suicide)\b/i

export function isPublicStreamUrl(value, id) {
  const match =
    typeof value === 'string' &&
    value.match(/^https:\/\/api\.audius\.co\/v1\/tracks\/([a-z0-9]{1,32})\/stream$/i)
  return !!match && match[1] === id?.slice(2)
}

function track(record) {
  if (
    typeof record.id !== 'string' ||
    !trackId.test(record.id) ||
    record.is_streamable !== true ||
    record.is_available !== true ||
    record.is_stream_gated !== false ||
    record.is_unlisted !== false ||
    record.access?.stream !== true ||
    record.stream_conditions ||
    record.is_explicit ||
    record.is_mature ||
    !Number.isFinite(record.duration) ||
    record.duration < 1
  )
    return null
  const title = mediaText(record.title).slice(0, 170)
  const artist = mediaText(record.user?.name).slice(0, 150)
  if (!title || !artist || exclude.test([title, artist, record.description, record.tags].join(' ')))
    return null
  const permalink = record.permalink
  if (typeof permalink !== 'string' || !/^\/[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(permalink)) return null
  return {
    id: 'au' + record.id,
    title,
    artist,
    album: '',
    source: 'audius',
    provider: 'audius_public',
    seconds: Math.round(record.duration),
    format: 'MP3',
    audioFormat: { codec: 'MP3', lossless: false },
    url: api + '/tracks/' + record.id + '/stream',
    link: website + permalink,
    downloadable: false,
  }
}

export async function publicMusicPage(query, offset, signal) {
  const q = query.trim().slice(0, 150)
  if (q.length < 2) return { items: [], next: null }
  const params = new URLSearchParams({ query: q, offset, limit: pageSize })
  const response = await fetch(api + '/tracks/search?' + params, {
    credentials: 'omit',
    redirect: 'error',
    signal,
  })
  if (!response.ok) throw new Error('El catálogo de música independiente no está disponible')
  const data = await response.json()
  if (!Array.isArray(data.data)) throw new Error('Respuesta de catálogo no válida')
  return {
    items: data.data.map(track).filter(Boolean),
    next: data.data.length >= pageSize ? offset + pageSize : null,
  }
}
