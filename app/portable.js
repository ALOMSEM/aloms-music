import { isOpenAudioUrl } from './openSources'
import { isPublicStreamUrl } from './publicStreaming'

const MAX_BYTES = 380000
const validId = /^(local[a-f\d]{64}|ep[0-4]|yt[A-Za-z0-9_-]{11}|dz\d+|au[A-Za-z0-9_-]{1,32}|ov[a-f\d-]{36}|ia:[A-Za-z0-9._-]{1,100}:[^:\s/?#]{1,250})$/
const clip = (value, n = 250) => (typeof value === 'string' ? value.trim().slice(0, n) : '')
const uuid = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i
function https(href, test) {
  try {
    const url = new URL(href)
    return url.protocol === 'https:' && url.username === '' && url.password === '' && !url.port && test(url)
      ? url.href
      : ''
  } catch {
    return ''
  }
}
function safeTrack(t) {
  if (!t || !validId.test(t.id) || !clip(t.title)) return
  const info = {
    id: t.id,
    title: clip(t.title),
    artist: clip(t.artist),
    album: clip(t.album),
    seconds: Math.max(0, Math.min(86400, Number(t.seconds) || 0)),
    explicit: !!t.explicit,
  }
  if (t.id.startsWith('au')) {
    const stream = t.provider === 'audius_public' && isPublicStreamUrl(t.url, t.id)
    return {
      ...info, source: 'audius', downloadable: false,
      ...(stream && {
        provider: 'audius_public', url: t.url, format: 'MP3',
        link: https(t.link, (u) => u.host === 'audius.co'),
      }),
    }
  }
  if ((t.id.startsWith('ov') && uuid.test(t.id.slice(2))) || t.id.startsWith('ia:')) {
    const url = isOpenAudioUrl(t.url) ? t.url : ''
    const license = https(t.license, (u) => u.host === 'creativecommons.org')
    if (url && license)
      return {
        ...info,
        source: 'openverse',
        url,
        license,
        licenseName: clip(t.licenseName, 25),
        format: /\.(flac|wav|oga|ogg|opus)$/i.test(url) ? String(url.split('.').at(-1)).toUpperCase() : 'MP3',
        link: https(t.link, (u) => ['www.jamendo.com', 'commons.wikimedia.org'].includes(u.host) ||
          (u.host === 'archive.org' && u.pathname.startsWith('/details/'))),
      }
  }
  if (t.id.startsWith('yt')) return { ...info, source: 'youtube', video: t.id.slice(2) }
  if (t.id.startsWith('dz')) return { ...info, source: 'deezer' }
}
export function makeBackup(playlists, byId) {
  const songs = new Set(playlists.flatMap((list) => list.ids))
  const tracks = Array.from(songs, (id) => safeTrack(byId(id))).filter(Boolean)
  const data = JSON.stringify(
    {
      format: 'aloms-playlists-v1',
      playlists: playlists.map((p) => ({ title: p.title, ids: p.ids })),
      tracks,
    },
    null,
    2,
  )
  if (new TextEncoder().encode(data).length > MAX_BYTES)
    throw Error('Exporta una playlist a la vez para reducir el tamaño.')
  return data
}
export async function readBackup(file) {
  if (file.size > MAX_BYTES) throw Error('El archivo de playlists supera el tamaño permitido.')
  let data
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw Error('El archivo JSON está dañado.')
  }
  if (data?.format !== 'aloms-playlists-v1' || !Array.isArray(data.playlists) || !Array.isArray(data.tracks))
    throw Error('Selecciona una copia de playlists exportada con ALOMS.')
  const playlists = data.playlists.flatMap((p) => {
    if (!p || !clip(p.title, 100) || !Array.isArray(p.ids)) return []
    return [
      {
        title: clip(p.title, 100),
        ids: [...new Set(p.ids.filter((id) => typeof id === 'string' && validId.test(id)))],
      },
    ]
  })
  return { playlists, tracks: data.tracks.map(safeTrack).filter(Boolean) }
}
