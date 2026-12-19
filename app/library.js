import { parseBlob } from 'music-metadata'
import { audioDetails } from './rimusic'
import { basicAudioFormat, makeMp3, sampleRates } from './audioQuality'
import { isOpenAudioUrl, openDownloadAllowed } from './openSources'
import { isPublicStreamUrl } from './publicStreaming'

export const genres = ['Phonk', 'Hip hop', 'Techno', 'Reggaetón', 'House', 'Lo-fi']
export const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
export const size = (bytes) =>
  bytes >= 1073741824 ? (bytes / 1073741824).toFixed(2) + ' GB' : (bytes / 1048576).toFixed(1) + ' MB'
export const clock = (sec) =>
  Number.isFinite(sec) && sec > 0
    ? Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0')
    : '0:00'
export const sample = (t) => t?.source === 'deezer'
export const remote = (t) =>
  t?.source === 'audius' || sample(t) || t?.source === 'youtube' || t?.source === 'openverse'
export const playable = (t) =>
  t?.source === 'local' ||
  (t?.source === 'audius' &&
    (t.storage === 'saved' || t.storage === 'cache' ||
      (t.provider === 'audius_public' && isPublicStreamUrl(t.url, t.id)))) ||
  (t?.source === 'openverse' && isOpenAudioUrl(t.url))
export const canSave = openDownloadAllowed
export const saved = (t) => !!t && (!remote(t) || t.storage === 'saved')
export const available = (t) => saved(t) || t?.storage === 'cache'
export const dbReady = new Promise((resolve, reject) => {
  const req = indexedDB.open('aloms-music', 1)
  req.onupgradeneeded = () => {
    req.result.createObjectStore('songs', { keyPath: 'id' })
    req.result.createObjectStore('files')
  }
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})
async function transaction(mode, run) {
  const db = await dbReady
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['songs', 'files'], mode)
    const request = run(tx.objectStore('songs'), tx.objectStore('files'))
    tx.oncomplete = () => resolve(request?.result)
    tx.onabort = () => reject(tx.error)
  })
}
export const readLibrary = () => transaction('readonly', (songs) => songs.getAll())
export const readFile = (id) => transaction('readonly', (_, files) => files.get(id))
export function writeSong(song, blob) {
  return transaction('readwrite', (songs, files) => {
    if (blob) files.put(blob, song.id)
    songs.put(song)
  })
}
export function removeSongs(ids) {
  return transaction('readwrite', (songs, files) => {
    for (const id of ids) {
      songs.delete(id)
      files.delete(id)
    }
  })
}
async function thumbnail(picture) {
  if (!picture) return ''
  const image = await createImageBitmap(new Blob([picture.data], { type: picture.format }))
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 320
  canvas.getContext('2d').drawImage(image, 0, 0, 320, 320)
  image.close()
  return canvas.toDataURL('image/jpeg', 0.84)
}
export async function inspect(file) {
  if (file.type.startsWith('video/') || (!/\.(mp3|wav|flac|aac|ogg|m4a|opus|oga)$/i.test(file.name) && !file.type.startsWith('audio/')))
    throw Error('Formato desconocido')
  const { common, format } = await parseBlob(file, { duration: true })
  const art = await thumbnail(common.picture?.[0]).catch(() => '')
  const fallback = file.name.replace(/\.[^.]+$/, '').split(' - ')
  const artist =
    common.artist || common.albumArtist || (fallback.length > 1 ? fallback.shift() : 'Artista desconocido')
  const title = common.title || fallback.join(' - ')
  const album = common.album || file.webkitRelativePath?.split('/').at(-2) || 'Sin álbum'
  const fingerprint = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  const id =
    'local' + Array.from(new Uint8Array(fingerprint), (x) => x.toString(16).padStart(2, '0')).join('')
  return {
    id,
    title,
    artist,
    album,
    audioInfo: audioDetails(format),
    audioFormat: basicAudioFormat(format),
    albumArtist: common.albumArtist || artist,
    number: common.trackNumber || 0,
    disc: common.discNumber || 1,
    art,
    seconds: format.duration || 0,
    source: 'local',
    bytes: file.size,
    added: Date.now(),
    format:
      file.name.split('.').pop().toUpperCase() +
      (format.bitrate ? ' · ' + Math.round(format.bitrate / 1000) + ' kb/s' : ''),
  }
}
export async function download(t, signal, options) {
  if (!canSave(t)) throw Error('Descarga no disponible')
  const endpoint =
    location.hostname === '127.0.0.1' ? '/open-audio' : 'https://catalog.aloms.invalid/open-audio'
  const file = new URL(t.url)
  const downloadUrl =
    file.hostname === 'upload.wikimedia.org'
      ? file.href
      : endpoint + '?' + new URLSearchParams({ file: t.url })
  const res = await fetch(downloadUrl, {
    signal,
    credentials: 'omit',
  })
  if (res.status !== 200) throw Error('La descarga no está disponible ahora.')
  const ct = res.headers.get('content-type') || ''
  if (!/^(audio\/|application\/(octet-stream|ogg|x-flac))/.test(ct)) throw Error('Archivo no compatible')
  const blob = await res.blob()
  if (!blob.size) throw Error('Archivo vacío')
  return prepareDownload(blob, t, signal, options)
}
export async function prepareDownload(blob, t, signal, options = {}) {
  let { format } = await parseBlob(blob, { skipCovers: true })
  if (!format.codec && !format.container) throw Error('Formato de descarga desconocido')
  const sourceFormat = basicAudioFormat(format)
  const kbps = Number(options.kbps)
  const hz = sampleRates.includes(options.hz) ? options.hz : 44100
  let storedFormat = t.format
  let usedOriginal = true
  let note = ''
  if ([96, 160, 320].includes(kbps)) {
    const sourceMP3 = /layer 3|mp3/i.test(sourceFormat.codec)
    if (!sourceMP3 || sourceFormat.hz !== hz || !sourceFormat.kbps || sourceFormat.kbps > kbps) {
      try {
        const mp3 = await makeMp3(blob, kbps, hz, signal)
        if (!mp3?.size) throw Error('Codificación vacía')
        const measured = (await parseBlob(mp3, { skipCovers: true })).format
        if (measured.sampleRate !== hz) throw Error('Frecuencia inesperada')
        blob = mp3
        format = measured
        storedFormat = 'MP3'
        usedOriginal = false
      } catch (error) {
        if (signal?.aborted) throw error
        note = 'Se guardó el original porque no se pudo convertir a MP3.'
      }
    }
  }
  const mime =
    {
      MP3: 'audio/mpeg',
      WAV: 'audio/wav',
      FLAC: 'audio/flac',
      M4A: 'audio/mp4',
      OGG: 'audio/ogg',
      AAC: 'audio/aac',
    }[storedFormat] || blob.type
  if (!document.createElement('audio').canPlayType(mime))
    throw Error('Formato incompatible con este dispositivo')
  return {
    blob: blob.slice(0, blob.size, mime),
    audioInfo: audioDetails(format),
    audioFormat: basicAudioFormat(format),
    storedFormat,
    usedOriginal,
    note,
  }
}
export async function localArt(track) {
  for (const link of [track.art, ...(track.mirrors || [])]) {
    if (!link?.startsWith('https:')) continue
    try {
      const res = await fetch(link, { signal: AbortSignal.timeout(3000) })
      if (res.ok)
        return await thumbnail({ format: res.headers.get('content-type'), data: await res.arrayBuffer() })
    } catch {
      /* Try another artwork replica. */
    }
  }
  return ''
}
export function spotifyUrl(text) {
  const value = text.trim()
  const m = value.match(
    /^(?:https?:\/\/open\.spotify\.com\/(?:intl-[a-zA-Z-]+\/)?(?:embed\/)?|spotify:)(track|album|playlist|artist)[/:]([a-zA-Z0-9]{22})(?:[/?#].*)?$/,
  )
  if (m)
    return {
      type: m[1],
      code: m[2],
      id: m[1] + '/' + m[2],
      url: 'https://open.spotify.com/' + m[1] + '/' + m[2],
    }
}
const pendingSpotify = new Map()
export function spotifyInfo(item) {
  if (!pendingSpotify.has(item.id)) {
    const work = fetchSpotifyInfo(item).finally(() => pendingSpotify.delete(item.id))
    pendingSpotify.set(item.id, work)
  }
  return pendingSpotify.get(item.id)
}
async function fetchSpotifyInfo(item) {
  const r = await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent(item.url), {
    signal: AbortSignal.timeout(9500),
  })
  if (!r.ok) throw Error('Enlace no disponible')
  const d = await r.json()
  return { ...item, title: d.title, art: d.thumbnail_url }
}
