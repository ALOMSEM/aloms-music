import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  House,
  Compass,
  LibraryBig,
  Heart,
  Download,
  Plus,
  ChevronLeft,
  ChevronRight,
  Search,
  Settings2,
  Music2,
  Ellipsis,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  ListMusic,
  CircleCheck,
  Check,
  Link2,
  X,
  HardDrive,
  Trash2,
  ArrowUpRight,
  FolderPlus,
  AudioLines,
  ChartNoAxesColumnIncreasing,
  FileText,
  Clock3,
  RotateCcw,
  RotateCw,
  ListPlus,
  ChevronDown,
  Maximize2,
  History,
  Disc3,
  Bookmark,
  WifiOff,
  ArrowUp,
  ArrowDown,
  LoaderCircle,
  PenLine,
  CloudDownload,
  FileMusic,
  Film,
  Import,
} from 'lucide-react'
import {
  genres,
  norm,
  size,
  clock,
  remote,
  saved,
  available,
  canSave,
  readLibrary,
  readFile,
  writeSong,
  removeSongs,
  inspect,
  sample,
  playable,
  download,
  prepareDownload,
  localArt,
  spotifyUrl,
  spotifyInfo,
} from './library'
import { SearchResults } from './Search'
import {
  normalize,
  performer,
  artistProfile,
  discography,
  groupTracks,
  catalogItem,
  detectLinks,
  importLink,
} from './catalog'
import { Preferences, LinkImport, TrackEditor } from './Panels'
import './style.css'
import './public.css'
import './discover.css'
import { Versions } from './Versions'
import { musicAlternatives, matchRecording, openMix, groupOpenTracks, audioVariant } from './openMusic'
import { starterMusic } from './openSeed'
import './music15.css'
import './music16.css'
import { CollectionTools, filterMusic } from './CollectionTools'
import { Lyrics, maxLyrics } from './Lyrics'
import { Videos } from './Videos'
import { References } from './References'
import { listVideos, videoType, writeVideo } from './videoLibrary'
import { makeBackup, readBackup } from './portable'
import { gainFor, measureAudio } from './volumeAnalysis'
import { displayRate } from './audioQuality'
import { updateDesktopEQ, normalizeBands } from './equalizer'
import './settings18.css'
import './settings17.css'
import { riPlaylists } from './rimusic'

import { NativeAudio } from './nativeAudio'
const windowsDeck = location.hostname === 'aloms.local' && !!window.chrome?.webview
const androidDeck =
  location.hostname === 'appassets.androidplatform.net' && /Android/.test(navigator.userAgent)
const webAudio = new Audio()
const eqAudio = new Audio()
webAudio.preload = 'auto'
const channel = () => (windowsDeck ? window.chrome.webview : window.androidPort)
const platformAudio = windowsDeck || androidDeck ? new NativeAudio(channel) : null
let audio = platformAudio || webAudio
const engines = platformAudio ? [platformAudio, webAudio, eqAudio] : [webAudio, eqAudio]
const engineName = () =>
  audio === eqAudio ? 'Procesamiento de audio' : audio === webAudio ? 'Audio directo' : 'Motor nativo'
if (windowsDeck)
  channel().addEventListener('message', (event) => {
    if (typeof event.data === 'string' && event.data.startsWith('deck:'))
      platformAudio.receive(JSON.parse(event.data.slice(5)))
  })
const prefs = JSON.parse(localStorage.getItem('prefs') || '{}')
const deviceSongs = new Map()
const catalog = new Map(starterMusic.map((t) => [t.id, t]))
const idleTrack = { id: '', title: 'Ninguna canción en reproducción', artist: 'Busca una canción o importa un archivo' }
for (const t of prefs.tracks || []) catalog.set(t.id, t)
const byId = (id) => deviceSongs.get(id) || catalog.get(id)
const unique = (ts) => Array.from(new Map(ts.map((t) => [t.id, t])).values())
const list = (ids) => ids.map(byId).filter(Boolean)
const ids = (ts) => ts.map((t) => t.id)
const home = { type: 'home' }
const allGenres = ['phonk', 'hip hop', 'techno', 'reggaeton', 'house', 'lofi']
const desc = [
  'Bajos potentes',
  'Rimas y beats',
  'Club y rave',
  'Ritmo latino',
  'Pista de baile',
  'Calma y estudio',
]
const android = /Android/.test(navigator.userAgent)
const mixArt = (i) => 'g' + i + '.webp'
const nameOf = (t) =>
  t.source === 'openverse'
    ? 'Catálogo abierto'
    : t.source === 'youtube'
      ? 'Referencia musical'
      : sample(t)
        ? 'Referencia'
        : remote(t)
            ? 'Música independiente'
            : 'En el dispositivo'
const albumKey = (t) =>
  t.album === 'Sin álbum' ? 'sin' : norm(t.album + ' • ' + (t.albumArtist || t.artist))
const shuffle = (ts) => {
  const result = ts.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
const sourceOf = (t) =>
  t.source === 'openverse'
    ? 'Catálogo abierto'
    : t.source === 'youtube'
      ? 'Referencia musical'
      : sample(t)
        ? 'Referencia musical'
        : remote(t)
          ? t.storage === 'saved'
            ? 'Descargada'
            : t.storage === 'cache'
              ? 'En caché'
              : canSave(t)
                ? 'Descarga disponible'
                : 'En línea'
          : t.format
const initial = {
  likes: [],
  history: [],
  playlists: [],
  links: [],
  albums: [],
  queue: [],
  index: 0,
  volume: 0.7,
  cache: 256,
  repeat: 0,
  random: false,
  shelf: [],
  pins: [],
  terms: [],
  rememberTerms: true,
  activity: true,
  autoplay: true,
  offline: false,
  clean: false,
  accent: '#c1fb55',
  openMusic: true,
  catalogReferences: true,
  cacheAuto: true,
  compact: false,
  playerTheme: 'cover',
  playShape: 'circle',
  progressStyle: 'standard',
  speed: 1,
  keepPitch: true,
  skipSilence: false,
  preferOriginal: false,
  fallbackQuality: true,
  losslessPreference: false,
  downloadMode: 'original',
  downloadRate: 44100,
  equalizer: false,
  eqBands: [0, 0, 0, 0, 0, 0],
  normalizeVolume: false,
  volumeLevel: 'normal',
  crossfade: 0,
  dataSaver: false,
  showLocal: true,
  showCovers: true,
  autoExpand: false,
  closeToTray: false,
  audioInfo: true,
  collectionSort: 'original',
  playlistSort: 'original',
  lyrics: {},
  onlineLyrics: true,
  playCounts: {},
  ...prefs,
}
let objectUrl,
  sequence = 0,
  waiting = 0
const flights = new Map()
function Icon({ icon: Symbol, label, onClick, cls = '', active = false, disabled = false, fill = false }) {
  return (
    <button
      type="button"
      className={'icon ' + cls + (active ? ' on' : '')}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Symbol fill={fill ? 'currentColor' : 'none'} />
    </button>
  )
}
const DataSaver = createContext(false)
function Cover({ item, cls = '' }) {
  const saver = useContext(DataSaver)
  const [failed, setFailed] = useState([])
  const art = [item?.art, ...(item?.mirrors || [])].find(
    (src) => src && !failed.includes(src) && (!saver || !src.startsWith('https://')),
  )
  return (
    <div className={'cover ' + cls}>
      {art ? (
        <img alt="" loading="lazy" src={art} onError={() => setFailed((old) => [...old, art])} />
      ) : (
        <Music2 />
      )}
    </div>
  )
}
function Head({ title, action, text = 'Ver todo' }) {
  return (
    <div className="heading">
      <h2>{title}</h2>
      {action && (
        <button className="see" onClick={action}>
          {text}
          <ChevronRight />
        </button>
      )}
    </div>
  )
}
function SleepCountdown({ end }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [end])
  return <span aria-label="Tiempo restante">{clock(Math.max(0, Math.ceil((end - now) / 1000)))}</span>
}
function PlayerRange() {
  const [time, tick] = useState(0)
  const [duration, total] = useState(0)
  useEffect(() => {
    const update = () => {
      const now = audio.currentTime
      const length = audio.duration
      tick(now || 0)
      total(Number.isFinite(length) ? length : 0)
    }
    update()
    for (const engine of engines) {
      engine.addEventListener('timeupdate', update)
      engine.addEventListener('durationchange', update)
    }
    return () => {
      for (const engine of engines) {
        engine.removeEventListener('timeupdate', update)
        engine.removeEventListener('durationchange', update)
      }
    }
  }, [])
  return (
    <div className="timeline">
      <span>{clock(time)}</span>
      <input
        aria-label="Posición"
        type="range"
        min="0"
        max={duration}
        value={time}
        step=".1"
        style={{ '--progress': (duration ? (100 * time) / duration : 0) + '%' }}
        onChange={(e) => {
          if (!duration) return
          const at = Number(e.target.value)
          tick(at)
          audio.currentTime = at
        }}
      />
      <span>{clock(duration)}</span>
    </div>
  )
}
function App() {
  const [s, set] = useState(initial)
  const ref = useRef(s)
  function patch(data) {
    ref.current = { ...ref.current, ...data }
    set(ref.current)
  }
  const [, redraw] = useState(0)
  const refresh = () => redraw((n) => n + 1)
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [playingFormat, setPlayingFormat] = useState('')
  const [formatNow, setFormatNow] = useState(null)
  const [privateSession, setPrivateSession] = useState(false)
  const [startupMode, setStartupMode] = useState('off')
  const privateRef = useRef(false)
  const [measurement, setMeasurement] = useState(null)
  const csvPicker = useRef()
  const backupPicker = useRef()
  const [toast, message] = useState('')
  const [videos, setVideos] = useState([])
  const [selectedVideo, setSelectedVideo] = useState(null)
  const videoImport = useRef(false)
  useEffect(() => {
    let mounted = true
    listVideos().then((items) => {
      if (mounted) setVideos((current) => [...new Map([...items, ...current].map((item) => [item.id, item])).values()].sort((a, b) => b.date - a.date))
    }).catch(() => {
      if (mounted) notify('No se pudo leer la colección de vídeos guardados')
    })
    return () => { mounted = false }
  }, [])
  const [page, show] = useState(home)
  const [modal, open] = useState(null)
  const [trend, trending] = useState([])
  const [lost, noNetwork] = useState(false)
  const [text, search] = useState('')
  const [sleep, setSleep] = useState(0)
  const [collectionQuery, setCollectionQuery] = useState('')
  const [collectionOffline, setCollectionOffline] = useState(false)
  const [groupQuery, setGroupQuery] = useState('')
  const [groupOffline, setGroupOffline] = useState(false)
  const importTo = useRef(null)
  const [category, categorize] = useState('Todo')
  const [linkPreview, preview] = useState(null)
  const [filter, choose] = useState('Todo')
  const [ready, setReady] = useState(false)
  const [pending, process] = useState('')
  const [expanded, expand] = useState(false)
  const [muted, mute] = useState(false)
  const [spotify, setSpotify] = useState(null)
  const pauseActive = () => audio.pause()
  const position = () => audio.currentTime
  const seekTo = (at) => {
    if (audio.duration) audio.currentTime = Math.max(0, Math.min(at, audio.duration))
  }
  const [collapsed, collapse] = useState(false)
  const [drag, dragging] = useState(false)
  const [name, rename] = useState('')
  const history = useRef([home]),
    pos = useRef(0),
    msgTimer = useRef(),
    importing = useRef(false)
  const input = useRef(),
    fileInput = useRef(),
    dirInput = useRef(),
    main = useRef(),
    requestId = useRef(0)
  const queue = list(s.queue),
    current = byId(s.queue[s.index]) || idleTrack
  const hasTrack = current !== idleTrack
  useEffect(() => {
    let active = true
    setMeasurement(null)
    if (s.normalizeVolume && available(current) && playingFormat) {
      measureAudio(
        current.id,
        () => readFile(current.id),
        current.seconds,
      ).then((value) => {
        if (active) setMeasurement(value ? { ...value, id: current.id } : null)
      })
    }
    return () => {
      active = false
    }
  }, [current.id, s.normalizeVolume, playingFormat])
  useEffect(() => {
    const gain = s.normalizeVolume && measurement?.id === current.id ? gainFor(s.volumeLevel, measurement) : 1
    audio.volume = Math.min(1, s.volume * gain)
  }, [s.volume, s.normalizeVolume, s.volumeLevel, measurement, playingFormat, current.id])
  useEffect(() => {
    function report() {
      if (audio === platformAudio) setFormatNow(platformAudio.format ? { ...platformAudio.format } : null)
    }
    platformAudio?.addEventListener('audioformat', report)
    return () => platformAudio?.removeEventListener('audioformat', report)
  }, [])
  useEffect(() => {
    const gains = normalizeBands(s.eqBands)
    if (androidDeck) platformAudio.setEqualizer(s.equalizer, gains)
    else if (audio === eqAudio) updateDesktopEQ(eqAudio, s.equalizer, gains)
  }, [s.equalizer, s.eqBands])
  const stored = Array.from(deviceSongs.values()).sort((a, b) => b.added - a.added)
  const local = stored.filter((t) => t.source === 'local')
  const downloads = stored.filter((t) => t.storage === 'saved')
  const cached = stored.filter((t) => t.storage === 'cache')
  const likes = list(s.likes).filter(playable),
    recent = list(s.history).filter(playable)
  const shelfTracks = list(s.shelf).filter(playable)
  const referenceTracks = unique(
    list([...s.shelf, ...s.likes, ...s.playlists.flatMap((p) => p.ids)]).filter((t) => !playable(t)),
  )
  const playlists = s.playlists
  const myTracks = unique([
    ...stored,
    ...shelfTracks,
    ...likes,
    ...list(playlists.flatMap((p) => p.ids)).filter(playable),
  ]).filter((t) => s.showLocal || t.source !== 'local')
  useEffect(() => {
    setGroupQuery('')
    setGroupOffline(false)
  }, [page.type, page.key, page.a?.key])
  function toggleSong(song) {
    const added = s.shelf.includes(song.id)
    patch({ shelf: added ? s.shelf.filter((id) => id !== song.id) : [song.id, ...s.shelf] })
    notify(added ? 'Quitada de Guardados' : 'Canción guardada en Tu biblioteca')
  }
  function togglePin(group) {
    const added = s.pins.some((a) => a.key === group.key)
    patch({ pins: added ? s.pins.filter((a) => a.key !== group.key) : [group, ...s.pins] })
    notify(added ? 'Quitado de Guardados' : 'Guardado en Tu biblioteca')
  }
  const albums = []
  const byAlbum = new Map()
  for (const t of local) {
    const key = albumKey(t)
    if (!byAlbum.has(key))
      byAlbum.set(key, {
        title: t.album,
        artist: t.album === 'Sin álbum' ? 'Archivos locales' : t.albumArtist || t.artist,
        art: t.art,
        ids: [],
        key,
      })
    const album = byAlbum.get(key)
    album.ids.push(t.id)
    if (!album.art) album.art = t.art
  }
  for (const album of byAlbum.values()) {
    album.ids.sort(
      (a, b) =>
        byId(a).disc - byId(b).disc ||
        byId(a).number - byId(b).number ||
        byId(a).title.localeCompare(byId(b).title, undefined, { numeric: true }),
    )
    if (s.showLocal) albums.push(album)
  }
  albums.push(...s.albums.filter((album) => album.key !== 'ep'))
  useEffect(() => {
    for (const engine of engines) {
      engine.defaultPlaybackRate = s.speed
      engine.playbackRate = s.speed
      engine.preservesPitch = s.keepPitch
    }
    if (androidDeck) platformAudio.omitSilence = s.skipSilence
  }, [s.speed, s.keepPitch, s.skipSilence])
  useEffect(() => {
    if (!windowsDeck) return
    const handle = ({ data }) => {
      if (typeof data !== 'string' || !data.startsWith('startup:')) return
      const result = data.slice(8)
      if (result === 'error') notify('Windows no permitió cambiar el inicio automático.')
      else setStartupMode(result)
    }
    const desktop = channel()
    desktop.addEventListener('message', handle)
    desktop.postMessage('window:startup:get')
    return () => desktop.removeEventListener('message', handle)
  }, [])
  useEffect(() => {
    if (windowsDeck) channel().postMessage('window:tray:' + (s.closeToTray ? 'on' : 'off'))
  }, [s.closeToTray])
  function notify(txt) {
    clearTimeout(msgTimer.current)
    message(txt)
    msgTimer.current = setTimeout(() => message(''), 3600)
  }
  function go(next, replace = false) {
    if (!replace) {
      history.current.splice(pos.current + 1)
      history.current.push(next)
      pos.current++
    } else history.current[pos.current] = next
    show(next)
    open(null)
    expand(false)
    choose('Todo')
    if (next.type !== 'search') {
      search('')
      categorize('Todo')
    }
    main.current?.scrollTo(0, 0)
  }
  function travel(step) {
    const target = history.current[pos.current + step]
    if (target) {
      pos.current += step
      go(target, true)
      search(target.query || '')
      categorize(target.category || 'Todo')
    }
  }
  function back() {
    if (modal) open(null)
    else if (spotify && !collapsed) collapse(true)
    else if (expanded) expand(false)
    else if (pos.current > 0) travel(-1)
    else if (page.type !== 'home') go(home)
    else return false
    return true
  }
  function remember(ts) {
    for (const t of ts)
      if (remote(t))
        catalog.set(t.id, {
          ...t,
          storage: undefined,
          bytes: undefined,
          art: t.art?.startsWith('data:') ? '' : t.art,
        })
  }
  function retry() {
    if (ref.current.offline || !ref.current.openMusic) return
    noNetwork(false)
    openMix('indie', 14)
      .then((ts) => {
        remember(ts)
        trending(ids(ts))
      })
      .catch(() => noNetwork(true))
  }
  useEffect(() => {
    for (const engine of engines) engine.volume = s.volume
    readLibrary()
      .then((ts) => {
        for (const t of ts) {
          deviceSongs.set(t.id, t)
          if (remote(t)) remember([t])
        }
        const prefs = ref.current
        const safe = prefs.queue.filter((id) => playable(byId(id)))
        const selected = prefs.queue[prefs.index]
        if (safe.length !== prefs.queue.length || !safe.length || !playable(byId(selected)))
          patch({
            queue: safe,
            index: Math.max(0, safe.indexOf(selected)),
            originalOrder: [],
          })
        setReady(true)
      })
      .catch(() => notify('No se pudo abrir la biblioteca del dispositivo'))
    if (!ref.current.offline) retry()
    window.addEventListener('online', retry)
    const loaded = () => setBusy(false)
    const play = () => {
      setBusy(false)
      setPlaying(true)
    }
    const pause = () => setPlaying(false)
    const handlers = {
      playing: play,
      pause,
      canplay: loaded,
      waiting: () => setBusy(true),
      ended: () => step(1, true),
      error: () => {
        setPlaying(false)
        setBusy(false)
      },
    }
    const cleanup = []
    for (const engine of engines) {
      for (const [name, handler] of Object.entries(handlers)) {
        const onEvent = () => {
          if (engine === audio) handler()
        }
        engine.addEventListener(name, onEvent)
        cleanup.push(() => engine.removeEventListener(name, onEvent))
      }
    }
    return () => {
      window.removeEventListener('online', retry)
      cleanup.forEach((remove) => remove())
    }
  }, [])
  useEffect(() => {
    if (!ready) return
    const keep = new Set([
      ...s.shelf,
      ...s.queue,
      ...s.likes,
      ...s.history,
      ...Object.keys(s.playCounts),
      ...s.playlists.flatMap((p) => p.ids),
      ...s.albums.flatMap((a) => a.ids),
    ])
    const tracks = Array.from(keep)
      .map((id) => catalog.get(id))
      .filter(remote)
      .map((t) => (sample(t) ? { ...t, url: '', fetched: 0 } : t))
    try {
      localStorage.setItem('prefs', JSON.stringify({ ...s, tracks }))
    } catch {
      notify('No queda espacio para guardar la biblioteca')
    }
  }, [s, ready])
  useEffect(() => {
    window.amBack = back
    window.amLink = (value) => {
      if (value.startsWith('files:')) {
        const files = JSON.parse(value.slice(6)).filter((file) => /^\/shared\/[a-f0-9-]+$/.test(file.path))
        const clips = files.filter((file) => file.kind === 'video')
        const music = files.filter((file) => file.kind !== 'video')
        if (clips.length) receiveVideos(clips)
        if (music.length) open({ type: 'import', files: music })
        return
      }
      const link = spotifyUrl(value)
      if (!link) return importText(value)
      searchFor(link.url)
      showSpotify(link)
    }
    if (window.pendingAlomsLink) {
      const link = window.pendingAlomsLink
      window.pendingAlomsLink = null
      window.amLink(link)
    }
    const paste = (e) => {
      if (e.target.closest('input,textarea') || modal || page.type === 'videos') return
      const value = e.clipboardData?.getData('text')
      if (value && detectLinks(value).length) {
        e.preventDefault()
        if (detectLinks(value).length === 1) window.amLink(value)
        else importText(value)
      }
    }
    window.addEventListener('paste', paste)
    const key = (e) => {
      if (e.key === 'Escape') {
        back()
        return
      }
      if (e.ctrlKey && e.key === ',') {
        e.preventDefault()
        open({ type: 'settings' })
        return
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (page.type === 'videos' && !modal && !expanded) main.current?.querySelector('.videoSearchField input')?.focus()
        else focusSearch()
        return
      }
      if (e.target.closest('input,textarea,button,select') || modal || spotify) return
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
      }
      if (e.key === 'ArrowRight') seekTo(position() + 10)
      if (e.key === 'ArrowLeft') seekTo(position() - 10)
    }
    window.addEventListener('keydown', key)
    window.amControl = (cmd) => {
      if (cmd === 'next') step(1)
      else if (cmd === 'prev') step(-1)
      else if (cmd === 'pause') pauseActive()
      else if (!playing) toggle()
    }
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('paste', paste)
    }
  })
  useEffect(() => {
    const ms = navigator.mediaSession
    if (ms) {
      ms.metadata = hasTrack ? new MediaMetadata({
        title: current.title,
        artist: current.artist,
        album: current.album || '',
        artwork: current.art ? [{ src: current.art }] : [],
      }) : null
      for (const [key, fn] of Object.entries({
        play: () => window.amControl('play'),
        pause: pauseActive,
        nexttrack: () => step(1),
        previoustrack: () => step(-1),
      })) {
        try {
          ms.setActionHandler(key, fn)
        } catch {}
      }
    }
    if (window.androidPort)
      window.androidPort.postMessage(
        JSON.stringify({ title: current.title, artist: current.artist, playing }),
      )
  }, [current.id, playing])
  useEffect(() => {
    const q = text.trim()
    const link = spotifyUrl(q)
    preview(null)
    if (s.offline) return
    if (link) {
      let active = true
      spotifyInfo(link)
        .then((info) => {
          if (active) preview(info)
        })
        .catch(() => {})
      return () => {
        active = false
      }
    }
    if (!q || /^https?:/i.test(q) || !s.rememberTerms || page.type !== 'search') return
    const handle = setTimeout(() => {
      patch({ terms: [q, ...ref.current.terms.filter((t) => norm(t) !== norm(q))].slice(0, 10) })
    }, 1400)
    return () => clearTimeout(handle)
  }, [text, s.offline, s.rememberTerms, page.type])
  useEffect(() => {
    if (!sleep) return
    const timer = setTimeout(
      () => {
        pauseActive()
        setSpotify(null)
        setSleep(0)
        notify('Temporizador finalizado')
      },
      Math.max(0, sleep - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [sleep])
  useEffect(() => {
    if (s.offline || (s.clean && current.explicit)) {
      if (s.offline) setSpotify(null)
      if (!available(current) || (s.clean && current.explicit)) resetAudio()
    }
  }, [s.offline, s.clean])
  function trimCache() {
    const cache = Array.from(deviceSongs.values())
      .filter((t) => t.storage === 'cache')
      .sort((a, b) => b.added - a.added)
    let bytes = 0
    const expired = cache.filter((t) => (bytes += t.bytes) > ref.current.cache * 1048576)
    if (expired.length) return discard(expired)
  }
  async function discard(ts) {
    const keys = ids(ts)
    for (const id of keys) deviceSongs.delete(id)
    try {
      await removeSongs(keys)
    } catch {
      for (const t of ts) deviceSongs.set(t.id, t)
      notify('No se ha podido liberar espacio')
    }
    refresh()
  }
  async function saveTrack(t, persist) {
    if (!canSave(t) || saved(byId(t.id))) return
    if (flights.has(t.id)) {
      const task = flights.get(t.id)
      if (persist) task.keep = true
      return task.promise
    }
    const job = { keep: persist, controller: new AbortController() }
    async function run() {
      const timer = setTimeout(() => job.controller.abort(), 100000)
      try {
        const cached = byId(t.id)
        const signal = job.controller.signal
        let obtained = cached.storage ? null : await download(t, signal)
        if (job.keep && ref.current.downloadMode !== 'original') {
          const original = obtained?.blob || (await readFile(t.id))
          if (original)
            obtained = await prepareDownload(original, cached, signal, {
              kbps: ref.current.downloadMode,
              hz: ref.current.downloadRate,
            })
        }
        const blob = obtained?.blob
        if (job.keep && obtained?.note) notify(obtained.note)
        const art = cached.storage || ref.current.dataSaver ? cached.art : await localArt(t)
        if (!job.keep && (!ref.current.cache || blob?.size > ref.current.cache * 1048576)) return
        const song = {
          ...cached,
          bytes: blob?.size || cached.bytes,
          audioInfo: obtained?.audioInfo || cached.audioInfo,
          audioFormat: obtained?.audioFormat || cached.audioFormat,
          storedFormat: obtained?.storedFormat || cached.storedFormat,
          added: Date.now(),
          art: art || t.art,
          storage: job.keep ? 'saved' : 'cache',
        }
        await writeSong(song, blob)
        if (job.keep && song.storage === 'cache') {
          song.storage = 'saved'
          await writeSong(song)
        }
        deviceSongs.set(t.id, song)
        if (!job.keep) await trimCache()
      } finally {
        clearTimeout(timer)
        flights.delete(t.id)
        refresh()
      }
    }
    job.promise = run()
    flights.set(t.id, job)
    refresh()
    return job.promise
  }
  async function saveGroup(ts, group) {
    if (s.offline) return notify('Desactiva el modo sin conexión para descargar')
    if (waiting) return notify('Ya hay una descarga en curso')
    waiting++
    const todo = unique(ts.filter((t) => canSave(t) && !saved(t)))
    let success = 0
    let error = ''
    try {
      for (const t of todo) {
        process('Descargando ' + (todo.indexOf(t) + 1) + ' de ' + todo.length)
        try {
          await saveTrack(t, true)
          if (saved(byId(t.id))) success++
        } catch (failure) {
          error = failure.message || 'Error al guardar la copia'
        }
      }
      if (group && ts.length && (!group.count || group.count === ts.length) && list(ids(ts)).every(saved)) {
        const key = group.key || 'list-' + group.title + '-' + ts[0].id
        const copy = {
          key,
          ids: ids(ts),
          title: group.title,
          artist: group.artist,
          art: '',
        }
        patch({ albums: [copy, ...ref.current.albums.filter((a) => a.key !== key)] })
        notify('Todas las canciones están disponibles sin conexión')
      } else
        notify(
          success
            ? success + ' de ' + ts.length + ' pistas guardadas en Descargas'
            : error || 'No se pudo completar la descarga',
        )
    } finally {
      process('')
      waiting--
    }
  }
  function importText(value = '') {
    if (ref.current.offline) return notify('Desactiva el modo sin conexión para importar enlaces')
    open({ type: 'links', value })
  }
  async function importUrls(urls) {
    if (importing.current) return notify('Ya hay una importación en curso')
    importing.current = true
    const failed = []
    let count = 0,
      duplicate = 0
    try {
      for (const [index, url] of urls.entries()) {
        process('Importando enlace ' + (index + 1) + ' de ' + urls.length)
        try {
          const item = await importLink(url)
          if (!item) throw Error('Sin resultado')
          const r = ref.current
          if (item.source === 'spotify' || item.source === 'reference') {
            if (r.links.some((x) => x.id === item.id)) {
              duplicate++
              continue
            }
            patch({ links: [item, ...r.links] })
          } else if (item.type) {
            if (r.pins.some((x) => x.key === item.key)) {
              duplicate++
              continue
            }
            patch({ pins: [item, ...r.pins] })
          } else {
            if (r.shelf.includes(item.id)) {
              duplicate++
              continue
            }
            remember([item])
            patch({ shelf: [item.id, ...r.shelf] })
          }
          count++
        } catch {
          failed.push(url)
        }
      }
      if (count) go({ type: 'library' })
      if (failed.length) open({ type: 'report', failed, links: true })
      else open(null)
      notify(count + ' enlaces añadidos' + (duplicate ? ' · ' + duplicate + ' repetidos' : ''))
    } finally {
      importing.current = false
      process('')
    }
  }
  async function importFiles(files, dest = importTo.current) {
    importTo.current = null
    if (!files.length) return
    if (importing.current || videoImport.current) return notify('Ya hay una importación en curso')
    importing.current = true
    const failed = [],
      songIds = []
    let count = 0,
      duplicates = 0
    try {
      for (const [index, file] of files.entries()) {
        process('Importando ' + (index + 1) + ' de ' + files.length + ' · ' + file.name)
        try {
          let audioFile = file
          if (file.path) {
            const response = await fetch(file.path)
            if (!response.ok) throw Error()
            const data = await response.blob()
            audioFile = new File([data], file.name || 'Audio compartido', { type: data.type })
          }
          const song = await inspect(audioFile)
          if (!deviceSongs.has(song.id)) {
            await writeSong(song, audioFile.slice(0, audioFile.size, audioFile.type || 'audio/mpeg'))
            deviceSongs.set(song.id, song)
            count++
          } else duplicates++
          songIds.push(song.id)
        } catch (e) {
          failed.push(
            file.name +
              ' · ' +
              (e.name === 'QuotaExceededError' ? 'Sin espacio' : 'Archivo no compatible o dañado'),
          )
        }
      }
      if (songIds.length && dest) {
        const r = ref.current
        let key = dest
        if (dest === 'new') {
          const title = files[0].webkitRelativePath?.split('/')[0] || byId(songIds[0]).album || 'Importadas'
          key = crypto.randomUUID()
          patch({ playlists: [{ key, title, ids: [...new Set(songIds)] }, ...r.playlists] })
        } else
          patch({
            playlists: r.playlists.map((p) =>
              p.key === key ? { ...p, ids: [...new Set([...p.ids, ...songIds])] } : p,
            ),
          })
        go({ type: 'playlist', key })
      } else if (count) go({ type: 'library' })
      if (failed.length) open({ type: 'report', failed })
      notify(
        count +
          ' importadas' +
          (duplicates ? ' · ' + duplicates + ' repetidas' : '') +
          (failed.length ? ' · ' + failed.length + ' sin importar' : ''),
      )
    } finally {
      importing.current = false
      process('')
      refresh()
    }
  }
  async function receiveVideos(files) {
    if (!files.length) return
    if (videoImport.current || importing.current) return notify('Ya hay una importación en curso')
    videoImport.current = true
    const savedVideos = []
    let failures = 0
    let noSpace = false
    try {
      for (const [index, item] of files.entries()) {
        process('Importando vídeo ' + (index + 1) + ' de ' + files.length)
        try {
          let file = item
          if (item.path) {
            const response = await fetch(item.path)
            if (!response.ok) throw new Error()
            const blob = await response.blob()
            file = new File([blob], item.name || 'Vídeo compartido', { type: blob.type })
          }
          savedVideos.push(await writeVideo(file))
        } catch (error) {
          failures++
          noSpace ||= error?.name === 'QuotaExceededError'
        }
      }
      if (savedVideos.length) {
        setVideos((existing) => [...savedVideos.slice().reverse(), ...existing])
        setSelectedVideo(savedVideos[0])
        go({ type: 'videos' })
      }
      const result = savedVideos.length === 1 ? 'Vídeo importado' : savedVideos.length + ' vídeos importados'
      const reason = noSpace ? 'sin espacio disponible' : 'formato no compatible o archivo inaccesible'
      notify(failures ? result + ' · ' + failures + ' sin importar (' + reason + ')' : result)
    } finally {
      videoImport.current = false
      process('')
    }
  }
  async function dropped(e) {
    e.preventDefault()
    dragging(false)
    const value = e.dataTransfer.getData('text/plain')
    if (value && detectLinks(value).length) return importText(value)
    const entries = Array.from(e.dataTransfer.items, (i) => i.webkitGetAsEntry?.()).filter(Boolean)
    const files = []
    async function read(entry) {
      if (entry.isFile) {
        const file = await new Promise((ok, fail) => entry.file(ok, fail))
        if (
          file.type.startsWith('audio/') || videoType(file.name, file.type) ||
          /\.(mp3|wav|flac|aac|ogg|m4a|opus|oga|webm)$/i.test(file.name)
        ) {
          Object.defineProperty(file, 'webkitRelativePath', { value: entry.fullPath.slice(1) })
          files.push(file)
        }
      } else if (entry.isDirectory) {
        const reader = entry.createReader()
        while (true) {
          const batch = await new Promise((ok, fail) => reader.readEntries(ok, fail))
          if (!batch.length) break
          for (const child of batch) await read(child)
        }
      }
    }
    const selected = Array.from(e.dataTransfer.files)
    try {
      for (const entry of entries) await read(entry)
      const input = entries.length ? files : selected
      if (!input.length) return notify('No se han encontrado archivos de música o vídeo')
      const clips = input.filter((file) => videoType(file.name, file.type))
      const music = input.filter((file) => !videoType(file.name, file.type))
      if (music.length) await importFiles(music, page.type === 'playlist' ? page.key : null)
      if (clips.length) await receiveVideos(clips)
    } catch {
      notify('No se ha podido leer la carpeta. Prueba con Importar archivos.')
    }
  }
  function exportLists(groups) {
    try {
      const data = makeBackup(groups, byId)
      if (androidDeck && window.androidPort) {
        window.androidPort.postMessage(JSON.stringify({ exportPlaylists: data }))
      } else {
        const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
        const link = document.createElement('a')
        link.href = url
        link.download = 'ALOMS-playlists.json'
        link.click()
        setTimeout(() => URL.revokeObjectURL(url), 2000)
      }
    } catch (error) {
      notify(error.message)
    }
  }
  async function restoreLists(file) {
    if (!file || importing.current) return
    importing.current = true
    try {
      const { playlists: imported, tracks } = await readBackup(file)
      const playlists = ref.current.playlists.slice()
      remember(tracks.filter((track) => !byId(track.id)))
      let added = 0
      for (const p of imported) {
        if (playlists.some((x) => x.title === p.title && x.ids.join() === p.ids.join())) continue
        playlists.push({ ...p, key: crypto.randomUUID() })
        added++
      }
      patch({ playlists })
      choose('Playlists')
      go({ type: 'library' })
      notify(added ? added + ' playlists importadas' : 'Estas playlists ya existen')
    } catch (error) {
      notify(error.message)
    } finally {
      importing.current = false
    }
  }
  async function importRi(file) {
    if (!file || importing.current) return
    importing.current = true
    process('Leyendo playlist CSV…')
    try {
      const { songs, groups, skipped } = await riPlaylists(file)
      const playlists = [...ref.current.playlists]
      const destinations = []
      for (const [title, entries] of groups) {
        const index = playlists.findIndex((p) => p.riSource === title)
        if (index !== -1) {
          const p = playlists[index]
          playlists[index] = { ...p, ids: [...new Set([...p.ids, ...entries])] }
          destinations.push(p.key)
        } else {
          const key = crypto.randomUUID()
          playlists.unshift({ key, title, riSource: title, ids: [...entries] })
          destinations.push(key)
        }
      }
      remember(songs)
      const updated = {
        ...ref.current,
        playlists,
        tracks: unique([
          ...(ref.current.tracks || []),
          ...songs,
          ...list([
            ...ref.current.likes,
            ...ref.current.shelf,
            ...ref.current.playlists.flatMap((p) => p.ids),
          ]).filter(remote),
        ]),
      }
      if (JSON.stringify(updated).length > 4500000)
        throw Error('La biblioteca es demasiado grande para guardar la lista completa.')
      patch({ playlists })
      go(destinations.length === 1 ? { type: 'playlist', key: destinations[0] } : { type: 'library' })
      notify(
        songs.length +
          ' referencias de la playlist' +
          (skipped ? ' · ' + skipped + ' filas sin identificador válido' : ''),
      )
    } catch (error) {
      notify(error.message)
    } finally {
      importing.current = false
      process('')
    }
  }
  function cleanup(t) {
    open(null)
    if (remote(t)) {
      patch({ albums: ref.current.albums.filter((a) => !a.ids.includes(t.id)) })
    } else {
      const r = ref.current
      const rest = (arr) => arr.filter((id) => id !== t.id)
      const q = rest(r.queue)
      if (current.id === t.id) resetAudio()
      patch({
        queue: q,
        index: Math.max(0, q.indexOf(current.id)),
        shelf: rest(r.shelf),
        likes: rest(r.likes),
        history: rest(r.history),
        playlists: r.playlists.map((p) => ({ ...p, ids: rest(p.ids) })),
        albums: r.albums.filter((a) => !a.ids.includes(t.id)),
      })
    }
    discard([t])
  }
  function resetAudio(fade = 0) {
    sequence++
    if (!fade) audio.pause()
    audio.removeAttribute('src')
    audio.load(fade)
    if (objectUrl) URL.revokeObjectURL(objectUrl)
    objectUrl = null
    if (!fade) setPlaying(false)
    setBusy(false)
    setPlayingFormat('')
    setFormatNow(null)
  }
  function findMusic(t, options) {
    if (t.type === 'track') setSpotify(null)
    open({ type: 'versions', t, options })
  }
  function showFull(t, chooseAnother = false) {
    if (chooseAnother || t.type === 'track') {
      findMusic(t)
      return
    }
    open(null)
    playSet([t])
  }
  function chooseVersion(t, choice) {
    remember([choice])
    open(null)
    playSet([choice])
  }
  function fullButton(t) {
    const label = 'Buscar audio'
    return (
      <button
        className="fullAction"
        aria-label={'Buscar audio · ' + t.title}
        title="Buscar audio"
        onClick={() => showFull(t)}
      >
        <Play fill="currentColor" />
        {label}
      </button>
    )
  }
  async function start(id, order, index, fade = 0) {
    const t = byId(id)
    if (!t) return
    const settings = ref.current
    if (settings.clean && t.explicit) return notify('Contenido explícito desactivado')
    main.current?.querySelector('video')?.pause()
    if (selectedVideo?.peer) setSelectedVideo(null)
    if (!playable(t)) {
      resetAudio()
      const currentRequest = sequence
      setSpotify(null)
      setBusy(true)
      try {
        const choices = await musicAlternatives(
          t.artist + ' ' + t.title,
          settings,
          Array.from(deviceSongs.values()),
        )
        if (sequence !== currentRequest) return
        const match = matchRecording(t, choices)
        if (!match) {
          findMusic(t, choices)
          return
        }
        remember([match])
        const updated = order.slice()
        updated[index] = match.id
        return start(match.id, updated, index)
      } finally {
        if (sequence === currentRequest) setBusy(false)
      }
    }
    if (!playable(t)) return notify('Esta ficha no contiene una grabación disponible')
    if (settings.offline && !available(t))
      return notify('Desactiva el modo sin conexión para escuchar esta pista')
    resetAudio(fade)
    setSpotify(null)
    setBusy(true)
    const token = sequence
    patch({ queue: order, index })
    try {
      const blob = available(t) ? await readFile(t.id) : null
      if (token !== sequence) return
      const description =
        blob ? t.audioInfo || t.format || 'Copia local'
          : t.source === 'openverse' ? 'Catálogo abierto · ' + t.format : 'Biblioteca de ALOMS'
      const stream = audioVariant(t, ref.current)
      const setup = async (engine, url, label) => {
        audio = engine
        audio.volume = ref.current.volume
        audio.muted = muted
        if (engine === platformAudio) {
          engine.blob = blob
          engine.extension = (t.storedFormat || t.format || '').match(/^[a-z0-9]+/i)?.[0]
          engine.src = blob ? 'local' : url
        } else {
          if (blob && !objectUrl) objectUrl = URL.createObjectURL(blob)
          engine.src = objectUrl || url
        }
        if (engine === eqAudio) await updateDesktopEQ(eqAudio, true, ref.current.eqBands)?.resume()
        if (!engine.getAttribute('src')) throw Error('Audio no disponible')
        setPlayingFormat(engineName() + ' · ' + label)
        await engine.play()
      }
      const useDesktopEQ = windowsDeck && ref.current.equalizer && available(t)
      const preferNative = platformAudio && (!windowsDeck || blob) && !useDesktopEQ
      try {
        await setup(useDesktopEQ ? eqAudio : preferNative ? platformAudio : webAudio, stream, description)
      } catch (error) {
        if (token !== sequence) return
        if (windowsDeck && (preferNative || useDesktopEQ)) {
          audio.load()
          await setup(webAudio, stream, description)
        } else if (stream !== t.url && ref.current.fallbackQuality) {
          audio.load()
          await setup(preferNative ? platformAudio : webAudio, t.url, 'Calidad de la fuente')
        } else throw error
      }
      if (token !== sequence) return
      if (ref.current.activity && !privateRef.current) {
        const previous = { ...ref.current.playCounts }
        const total = (Number(previous[id]) || 0) + 1
        delete previous[id]
        patch({
          history: [id, ...ref.current.history.filter((x) => x !== id)].slice(0, 80),
          playCounts: Object.fromEntries([...Object.entries(previous).slice(-499), [id, total]]),
        })
      }
      if (
        canSave(t) &&
        !available(t) &&
        !ref.current.dataSaver &&
        ref.current.cacheAuto &&
        ref.current.cache &&
        t.format === 'MP3'
      )
        saveTrack(t, false).catch(() => {})
    } catch {
      if (token === sequence) {
        setBusy(false)
        setPlaying(false)
        notify(
          remote(t)
            ? 'No se pudo reproducir. Comprueba la red o prueba otra pista.'
            : 'El dispositivo no puede reproducir este archivo.',
        )
      }
    }
  }
  function playSet(ts, i = 0) {
    if (!ts.length) return
    const selected = ts[i]
    if (!playable(selected)) {
      if (selected) findMusic(selected)
      return
    }
    const q = ids(
      ts.filter(
        (t) => playable(t) && (!ref.current.clean || !t.explicit) && (!ref.current.offline || available(t)),
      ),
    )
    i = q.indexOf(selected.id)
    if (i < 0) return notify('Elige una canción disponible')
    const order = ref.current.random ? [q[i], ...shuffle(q.filter((_, k) => k !== i))] : q
    if (ref.current.random) patch({ originalOrder: q })
    if (ref.current.autoExpand) expand(true)
    start(q[i], order, ref.current.random ? 0 : i)
  }
  function toggle() {
    if (!hasTrack) return
    const r = ref.current
    if (r.offline && !available(current)) return notify('Elige una canción disponible sin conexión')
    if (r.clean && current.explicit) return notify('Contenido explícito desactivado')
    if (!audio.paused) {
      audio.pause()
      return
    }
    if (!audio.getAttribute('src') || audio.error || busy) {
      start(r.queue[r.index], r.queue, r.index)
      return
    }
    setSpotify(null)
    main.current?.querySelector('video')?.pause()
    if (selectedVideo?.peer) setSelectedVideo(null)
    audio.play().catch(() => notify('No se pudo continuar la reproducción'))
  }
  function nextIndex(r, delta, auto) {
    for (let i = 1; i <= r.queue.length; i++) {
      const n = (r.index + delta * i + r.queue.length) % r.queue.length
      if (auto && !r.repeat && n <= r.index) break
      const t = byId(r.queue[n])
      if (playable(t) && (!r.offline || available(t)) && (!r.clean || !t.explicit)) return n
    }
    return -1
  }
  useEffect(() => {
    if (!platformAudio) return
    function onTick() {
      const r = ref.current
      if (
        audio !== platformAudio ||
        audio.paused ||
        !r.crossfade ||
        !r.autoplay ||
        r.repeat === 2 ||
        (windowsDeck && r.equalizer) ||
        !audio.duration
      )
        return
      const remaining = (audio.duration - audio.currentTime) / r.speed
      if (remaining > r.crossfade || remaining < 0.15) return
      const next = nextIndex(r, 1, true)
      if (
        next === r.index ||
        next < 0 ||
        !available(byId(r.queue[r.index])) ||
        !available(byId(r.queue[next]))
      )
        return
      start(r.queue[next], r.queue, next, remaining)
    }
    platformAudio.addEventListener('timeupdate', onTick)
    return () => platformAudio.removeEventListener('timeupdate', onTick)
  })
  function step(delta, auto = false) {
    const r = ref.current
    if (auto && r.repeat === 2) {
      seekTo(0)
      audio.play().catch(() => {})
      return
    }
    if (delta < 0 && position() > 4) {
      seekTo(0)
      return
    }
    if (auto && (!r.autoplay || (r.index === r.queue.length - 1 && !r.repeat))) {
      setPlaying(false)
      return
    }
    const n = nextIndex(r, delta, auto)
    if (n >= 0) {
      start(r.queue[n], r.queue, n)
      return
    }
    if (!auto) notify('Sin más canciones disponibles')
  }
  function like(t) {
    const has = s.likes.includes(t.id)
    patch({ likes: has ? s.likes.filter((id) => id !== t.id) : [t.id, ...s.likes] })
  }
  function addPlaylist(p, t) {
    const incoming = t.ids || [t.id]
    patch({
      playlists: playlists.map((pl) =>
        pl === p ? { ...p, ids: [...new Set([...p.ids, ...incoming])] } : pl,
      ),
    })
    open(null)
    notify('En ' + p.title)
  }
  function editPlaylist(p, t) {
    rename(p?.title || '')
    open({ type: 'edit', p, t })
  }
  function submitPlaylist(e) {
    e.preventDefault()
    if (!name.trim()) return
    if (modal.p)
      patch({ playlists: playlists.map((p) => (p === modal.p ? { ...p, title: name.trim() } : p)) })
    else {
      const p = {
        key: crypto.randomUUID(),
        title: name.trim(),
        ids: modal.t ? [...new Set(modal.t.ids || [modal.t.id])] : [],
      }
      patch({ playlists: [p, ...playlists] })
      if (!modal.t) go({ type: 'playlist', key: p.key })
      else notify('Añadida a ' + p.title)
    }
    open(null)
  }
  function focusSearch() {
    go({ type: 'search', query: text })
    setTimeout(() => input.current?.focus(), 20)
  }
  function showSpotify(link) {
    if (s.offline) return notify('Consulta el enlace cuando tengas conexión')
    open(null)
    expand(false)
    collapse(false)
    const info = linkPreview?.id === link.id ? linkPreview : link
    setSpotify(info)
    if (!info.title && link.source !== 'reference')
      spotifyInfo(link)
        .then((info) => {
          setSpotify((current) => (current?.id === info.id ? info : current))
          const r = ref.current
          if (r.links.some((l) => l.id === link.id))
            patch({ links: r.links.map((l) => (l.id === link.id ? info : l)) })
        })
        .catch(() => notify('La ficha de este enlace no está disponible'))
  }
  function searchFor(value) {
    search(value)
    if (!value) categorize('Todo')
    if (value.trim()) {
      const next = { type: 'search', query: value, category }
      if (page.type === 'search') main.current?.scrollTo(0, 0)
      if (page.type === 'search') {
        history.current[pos.current] = next
        show(next)
      } else go(next)
    }
  }
  function submitSearch(e) {
    e.preventDefault()
    const item = spotifyUrl(text)
    if (detectLinks(text).length > 1) {
      importText(text)
      return
    }
    if (item) {
      showSpotify(item)
      input.current.blur()
    } else if (/^https?:/i.test(text)) importText(text)
    else if (text.trim()) input.current.blur()
  }
  async function loadMix(i) {
    if (s.offline || !s.openMusic)
      return notify('Activa el catálogo abierto y la conexión para abrir las mezclas')
    const ticket = ++requestId.current
    const dest = { type: 'mix', i }
    go(dest)
    try {
      const ts = await openMix(allGenres[i], 20)
      remember(ts)
      Object.assign(dest, { ids: ids(ts) })
    } catch {
      dest.failed = true
    }
    if (ticket === requestId.current) refresh()
  }
  async function openAlbum(a) {
    if (s.offline) return notify('Abre Descargas para escuchar tus álbumes sin conexión')
    const dest = { type: 'remote', a }
    go(dest)
    try {
      const data = sample(a)
        ? await groupTracks(a)
        : {
            songs: a.ids?.length ? list(a.ids) : await openMix([a.artist, a.title].filter(Boolean).join(' ')),
          }
      remember(data.songs)
      dest.ids = ids(data.songs)
      dest.next = data.next
    } catch {
      dest.failed = true
    }
    refresh()
  }
  async function openArtist(a) {
    if (a.source !== 'local' && s.offline) return notify('Se necesita conexión para ver este artista')
    const dest = { type: 'artist', a }
    go(dest)
    try {
      if (a.source === 'local') {
        const songs = myTracks.filter((t) => normalize(t.artist) === normalize(a.title))
        dest.ids = ids(songs)
        dest.albums = albums.filter((album) => album.ids.some((id) => dest.ids.includes(id)))
      } else {
        const data = sample(a)
          ? await artistProfile(a.id)
          : await (async () => {
              const songs = (await openMix(a.title)).filter((t) => normalize(t.artist) === normalize(a.title))
              return { songs, albums: groupOpenTracks(songs).albums }
            })()
        remember(data.songs)
        dest.ids = ids(data.songs)
        dest.albums = data.albums
        dest.next = data.next
        if (data.profile) dest.a = data.profile
      }
    } catch {
      dest.failed = true
    }
    refresh()
  }
  async function loadMore(dest) {
    if (dest.waiting) return
    dest.waiting = true
    refresh()
    try {
      if (dest.type === 'artist') {
        const data = await discography(dest.a.id, dest.next)
        dest.albums = unique([...dest.albums, ...data.albums])
        dest.next = data.next
      } else {
        const data = await groupTracks(dest.a, dest.next)
        remember(data.songs)
        dest.ids.push(...ids(data.songs))
        dest.next = data.next
      }
    } catch {
      notify('No se pudieron cargar más resultados')
    } finally {
      dest.waiting = false
      refresh()
    }
  }
  function moreGroup() {
    if (!page.next) return null
    return (
      <button className="soft more" disabled={page.waiting} onClick={() => loadMore(page)}>
        {page.type === 'artist' ? 'Más álbumes' : 'Más canciones'}
        <ChevronDown />
      </button>
    )
  }
  function pinButton(a) {
    const pinned = s.pins.some((item) => item.key === a.key)
    return (
      <button className="soft" onClick={() => togglePin(a)}>
        {pinned ? <CircleCheck /> : <Bookmark />}
        {pinned ? 'Guardado' : 'Guardar'}
      </button>
    )
  }
  function artistView() {
    const a = page.a
    if (page.failed) return offline(() => openArtist(a))
    if (!page.ids) return loading
    const tracks = list(page.ids).filter((t) => !s.clean || !t.explicit)
    const songs = tracks.filter(playable)
    const references = tracks.filter(sample)
    const shown = page.expanded ? songs : songs.slice(0, 5)
    return (
      <>
        <div className="collection performer">
          <Cover item={a} />
          <div className="details">
            <div className="eyebrow">Artista · {a.artist}</div>
            <h1>{a.title}</h1>
            <div className="actions">
              {playButton(songs, 'Reproducir')}
              {a.source !== 'local' && pinButton(a)}
            </div>
          </div>
        </div>
        {!!references.length && (
          <>
            <Head title="Fichas de canciones" />
            <References tracks={references.slice(0, 20)} Cover={Cover} onOpen={(t) => open({ type: 'options', t })} />
          </>
        )}
        {!!songs.length && (
          <>
            <Head
              title={a.source === 'local' ? 'Canciones' : 'Populares'}
              action={
                songs.length > 5
                  ? () => {
                      page.expanded = !page.expanded
                      refresh()
                    }
                  : null
              }
              text={page.expanded ? 'Ver menos' : 'Ver todas'}
            />
            {rows(shown, false, false, songs)}
          </>
        )}
        {!!page.albums?.length && (
          <>
            <Head title="Discografía" />
            {albumCards(page.albums, a.source === 'local' ? toAlbum : openAlbum)}
            {moreGroup()}
          </>
        )}
        {!songs.length &&
          !page.albums?.length &&
          empty('Sin canciones disponibles', 'Prueba en el otro catálogo.')}
      </>
    )
  }
  const pageList = playlists.find((p) => p.key === page.key)
  const nav = (type, label, IconComp) => (
    <button
      key={type}
      className={'nav ' + (page.type === type && !expanded ? 'active' : '')}
      onClick={() => go({ type })}
    >
      <IconComp />
      {label}
    </button>
  )
  const controls = (
    <div className="controls">
      <Icon
        label="Aleatorio"
        icon={Shuffle}
        disabled={!hasTrack}
        active={s.random}
        onClick={() => {
          if (s.random) {
            const source = s.originalOrder
            const intact = source && [...source].sort().join() === [...s.queue].sort().join()
            const order = intact ? source : s.queue
            patch({ random: false, queue: order, index: order.indexOf(current.id), originalOrder: [] })
            return
          }
          const reordered = [current.id, ...shuffle(s.queue.filter((_, k) => k !== s.index))]
          patch({ random: true, queue: reordered, index: 0, originalOrder: s.queue })
        }}
      />
      <Icon label="Anterior" icon={SkipBack} fill disabled={!hasTrack} onClick={() => step(-1)} />
      <Icon
        label={playing ? 'Pausar' : 'Reproducir'}
        icon={busy ? LoaderCircle : playing ? Pause : Play}
        fill={!busy}
        cls={'bigplay ' + (busy ? 'spin' : '')}
        disabled={!hasTrack}
        onClick={toggle}
      />
      <Icon label="Siguiente" icon={SkipForward} fill disabled={!hasTrack} onClick={() => step(1)} />
      <Icon
        label={['Repetir cola', 'Repetir canción', 'Desactivar repetición'][s.repeat]}
        icon={s.repeat === 2 ? Repeat1 : Repeat}
        active={!!s.repeat}
        onClick={() => patch({ repeat: (s.repeat + 1) % 3 })}
      />
    </div>
  )
  function heart(t) {
    const liked = s.likes.includes(t.id)
    return (
      <Icon
        icon={Heart}
        label={liked ? 'Quitar de favoritos' : 'Añadir a favoritos'}
        active={liked}
        fill={liked}
        onClick={() => like(t)}
      />
    )
  }
  function rows(ts, compact = false, queuePage = false, playOrder = ts) {
    if (!queuePage) {
      ts = ts.filter(playable)
      playOrder = playOrder.filter(playable)
    }
    return (
      <div className={'rows ' + (compact ? 'compact' : '')}>
        {ts.map((t, i) => {
          const active = current.id === t.id && (!queuePage || i === s.index)
          return (
            <div key={t.id + i} className={'track ' + (active ? 'current' : '')}>
              <button
                className="trackMain"
                onClick={() =>
                  active && (queuePage || s.queue.join() === ids(playOrder).join())
                    ? toggle()
                    : queuePage
                      ? start(t.id, ids(ts), i)
                      : playSet(playOrder, i)
                }
              >
                <span className="number">
                  {active && playing ? <AudioLines /> : String(i + 1).padStart(2, '0')}
                </span>
                <Cover item={t} />
                <span className="info">
                  <b>{t.title}</b>
                  <small>
                    {sample(t) && <span className="badge">Ficha</span>}
                    {t.explicit && <span className="explicit">E</span>}
                    {t.source === 'youtube' && <span className="badge">Enlace</span>}
                    {t.source === 'openverse' && <span className="badge">Abierta</span>}
                    {t.artist}
                  </small>
                </span>
              </button>
              {!compact && (
                <span className="album">
                  {sample(t) ? 'Referencia · ' : ''}
                  {t.album || nameOf(t)}
                </span>
              )}
              {queuePage ? (
                <div className="actions">
                  {i !== s.index && (
                    <>
                      <Icon label="Subir" icon={ArrowUp} disabled={!i} onClick={() => moveQueue(i, i - 1)} />
                      <Icon
                        label="Bajar"
                        icon={ArrowDown}
                        disabled={i === ts.length - 1}
                        onClick={() => moveQueue(i, i + 1)}
                      />
                      <Icon label="Quitar de la cola" icon={X} onClick={() => moveQueue(i, -1)} />
                    </>
                  )}
                </div>
              ) : (
                <>
                  <span className="status" title={sourceOf(t)}>
                    {t.storage === 'saved' ? (
                      <CircleCheck />
                    ) : t.storage === 'cache' ? (
                      <HardDrive />
                    ) : flights.has(t.id) ? (
                      <LoaderCircle className="spin" />
                    ) : canSave(t) ? (
                      <CloudDownload />
                    ) : null}
                  </span>
                  <span className="length">{clock(t.seconds)}</span>
                  {!compact && remote(t) && (
                    <Icon
                      icon={s.shelf.includes(t.id) ? CircleCheck : Plus}
                      label={s.shelf.includes(t.id) ? 'Quitar de Guardados' : 'Guardar canción'}
                      active={s.shelf.includes(t.id)}
                      cls="saveQuick"
                      onClick={() => toggleSong(t)}
                    />
                  )}
                  {heart(t)}
                  <Icon
                    icon={Ellipsis}
                    label={'Opciones de ' + t.title}
                    onClick={() => open({ type: 'options', t })}
                  />
                </>
              )}
            </div>
          )
        })}
      </div>
    )
  }
  function moveQueue(from, to) {
    const q = s.queue.map((id, i) => ({ id, i }))
    const [item] = q.splice(from, 1)
    if (to >= 0) q.splice(to, 0, item)
    patch({ queue: ids(q), index: q.findIndex((x) => x.i === s.index) })
  }
  function mixes() {
    return (
      <div className="mixes">
        {genres.map((g, i) => (
          <button className="mix" key={g} onClick={() => loadMix(i)}>
            <div className="mixart">
              <img src={mixArt(i)} alt="" />
              <span>
                <Play fill="currentColor" />
              </span>
            </div>
            <b>{g}</b>
            <small>{desc[i]}</small>
          </button>
        ))}
      </div>
    )
  }
  function albumCards(items, action) {
    return (
      <div className="cards">
        {items.map((a) => (
          <button key={a.id || a.key} className="mix" onClick={() => action(a)}>
            <Cover item={a.art ? a : byId(a.ids?.[0])} />
            <b>{a.title}</b>
            <small>{a.artist || (a.ids?.length || 0) + ' canciones'}</small>
          </button>
        ))}
      </div>
    )
  }
  function links(items) {
    return (
      <div className="linkGrid">
        {items.map((l) => (
          <button className="linkSong" key={l.id} onClick={() => showSpotify(l)}>
            <Cover item={l} />
            <span className="info">
              <b>{l.title || 'Enlace musical'}</b>
              <small>
                Enlace ·{' '}
                {l.type === 'artist'
                  ? 'Artista'
                  : l.type === 'playlist'
                    ? 'Playlist'
                    : l.type === 'track'
                      ? 'Canción'
                      : 'Álbum'}
              </small>
            </span>
            <Play />
          </button>
        ))}
      </div>
    )
  }
  function empty(title, body, action, label, Symbol = Music2) {
    return (
      <div className="empty">
        <Symbol />
        <h3>{title}</h3>
        {body && <p>{body}</p>}
        {action && (
          <button className="soft" onClick={action}>
            {label}
          </button>
        )}
      </div>
    )
  }
  const loading = (
    <div className="load">
      <LoaderCircle className="spin" />
      Cargando música…
    </div>
  )
  const offline = (fn) =>
    empty(
      'No se pudo conectar',
      'Puedes seguir escuchando la música guardada en el dispositivo.',
      fn,
      'Reintentar',
      WifiOff,
    )
  const toAlbum = (a) => go({ type: 'album', a })
  function picks() {
    return lost ? offline(retry) : trend.length ? rows(list(trend).slice(0, 8), true) : loading
  }
  function playButton(ts, label = 'Reproducir') {
    const same = s.queue.join() === ids(ts).join() && playing
    return (
      <button className="primary" disabled={!ts.length} onClick={() => (same ? toggle() : playSet(ts))}>
        {same ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        {same ? 'Pausar' : label}
      </button>
    )
  }
  function feature() {
    return (
      <section className="hero publicHero">
        <h1>{s.offline ? 'Tu música sin conexión' : 'Música abierta'}</h1>
        <p>{s.offline ? 'Escucha tus importaciones y descargas.' : 'Encuentra grabaciones completas con su licencia y sus créditos.'}</p>
        <div className="actions">
          <button className="primary" onClick={focusSearch}><Search /> Buscar música</button>
          <button className="glass" onClick={() => open({ type: 'import' })}><Import /> Importar archivos</button>
        </div>
      </section>
    )
  }
  function searchView() {
    return (
      <SearchResults
        query={text}
        category={category}
        change={(f) => {
          categorize(f)
          history.current[pos.current].category = f
          main.current?.scrollTo(0, 0)
        }}
        settings={s}
        remember={remember}
        local={myTracks}
        albums={albums}
        playlists={playlists}
        rows={rows}
        cards={albumCards}
        links={links}
        openAlbum={openAlbum}
        toAlbum={toAlbum}
        playSet={playSet}
        byId={byId}
        openPlaylist={(p) => go({ type: 'playlist', key: p.key })}
        Cover={Cover}
        Head={Head}
        openArtist={openArtist}
        openReference={(t) => open({ type: 'options', t })}
        importText={importText}
        linkPreview={linkPreview}
        empty={empty}
        runQuery={searchFor}
        removeTerm={(term) => patch({ terms: term ? s.terms.filter((x) => x !== term) : [] })}
        mixes={mixes}
        picks={picks}
      />
    )
  }
  function groupView(title, ts, group = {}, kind = 'Playlist') {
    const references = sample(group) ? ts.filter(sample) : []
    ts = ts.filter(playable)
    const shown = filterMusic(ts, groupQuery, s.playlistSort, s.offline || groupOffline)
    const isList = page.type === 'playlist' && pageList
    const eligible = ts.filter((t) => canSave(t) && !saved(t)).length
    const complete = sample(group) || !group.count || group.count <= ts.length
    const art = group.art ? group : ts[0]
    const savedAlbum = s.albums.some((a) => a.key === group.key)
    return (
      <>
        <div className="collection">
          <Cover item={art} />
          <div className="details">
            <div className="eyebrow">{kind}</div>
            <h1>{title}</h1>
            <p>
              {group.artist ? group.artist + ' · ' : ''}
              {references.length ? references.length + ' fichas de canciones' : ts.length + ' canciones · ' + Math.round(ts.reduce((n, t) => n + t.seconds, 0) / 60) + ' min'}
            </p>
            <div className="actions">
              {playButton(shown, 'Reproducir')}
              {page.type === 'remote' && pinButton(group)}
              {page.type === 'remote' && group.performer && (
                <button className="soft" onClick={() => openArtist(performer(group.performer, group.artist))}>
                  Ver artista
                </button>
              )}
              {!isList && ts.length > 0 && (
                <Icon
                  icon={ListPlus}
                  label="Añadir canciones a playlist"
                  onClick={() => open({ type: 'add', t: { ids: ids(ts) } })}
                />
              )}
              {isList && (
                <Icon
                  icon={Plus}
                  label="Importar a esta playlist"
                  onClick={() => open({ type: 'import', dest: pageList.key })}
                />
              )}
              {!!eligible && (
                <button className="soft" onClick={() => saveGroup(ts, group)}>
                  <Download />
                  {complete && ts.every((t) => canSave(t) || saved(t))
                    ? 'Guardar sin conexión'
                    : 'Guardar ' + eligible + ' disponibles'}
                </button>
              )}
              {!!ts.length && complete && ts.every(saved) && (
                <span className="ok">
                  <CircleCheck />
                  Sin conexión
                </span>
              )}
              {isList && (
                <>
                  <Icon label="Editar nombre" icon={PenLine} onClick={() => editPlaylist(pageList)} />
                  <Icon label="Exportar playlist" icon={Download} onClick={() => exportLists([pageList])} />
                  <Icon
                    label="Reordenar playlist"
                    icon={ListMusic}
                    onClick={() => open({ type: 'arrange', p: pageList })}
                  />
                  <Icon
                    label="Eliminar playlist"
                    icon={Trash2}
                    onClick={() => open({ type: 'deleteList', p: pageList })}
                  />
                </>
              )}
              {savedAlbum && (
                <Icon
                  label="Quitar álbum de Descargas"
                  icon={Trash2}
                  onClick={() => open({ type: 'deleteAlbum', a: group })}
                />
              )}
            </div>
          </div>
        </div>
        {!complete && (
          <p>
            Se muestran {ts.length} de {group.count} pistas.
          </p>
        )}
        {!!ts.length && (
          <CollectionTools
            group
            query={groupQuery}
            onQuery={setGroupQuery}
            order={s.playlistSort}
            onOrder={(order) => patch({ playlistSort: order })}
            onlyOffline={s.offline || groupOffline}
            onOffline={setGroupOffline}
          />
        )}
        {references.length > 0 && <References tracks={references} Cover={Cover} onOpen={(t) => open({ type: 'options', t })} />}
        {ts.length
          ? shown.length
            ? rows(shown)
            : empty('Ninguna canción coincide', 'Prueba a cambiar los filtros.', null, null, Search)
          : !references.length && empty(
              'Todavía no hay canciones',
              'Añade canciones desde el menú de cada pista.',
              focusSearch,
              'Buscar música',
            )}
      </>
    )
  }
  function body() {
    switch (page.type) {
      case 'videos':
        return <Videos offline={s.offline} dataSaver={s.dataSaver} locals={videos} selected={selectedVideo}
          onSelect={(item) => {
            if (item.peer) pauseActive()
            setSelectedVideo(item)
            main.current?.scrollTo(0, 0)
          }}
          onClose={() => setSelectedVideo(null)} onImport={receiveVideos}
          onCompanion={androidDeck ? (query) => {
            if (!window.androidPort) return notify('Vuelve a intentarlo en unos segundos')
            window.androidPort.postMessage(JSON.stringify({ openVideoCompanion: query }))
          } : undefined}
          onVideoPlay={pauseActive} onRemove={(id) => {
            setVideos((current) => current.filter((item) => item.id !== id))
            setSelectedVideo(null)
          }} />
      case 'home':
        if (s.offline)
          return (
            <>
              {feature()}
              <Head title="Disponible sin conexión" />
              {rows(myTracks.filter(available))}
            </>
          )
        return (
          <>
            {feature()}
            {s.openMusic && (
              <>
                <Head title="Grabaciones abiertas" action={() => go({ type: 'open-library' })} text="Ver colección" />
                {rows(starterMusic.slice(0, 6), true)}
                <Head title="Mezclas por género" action={() => go({ type: 'explore' })} text="Explorar" />
                {mixes()}
              </>
            )}
            {recent.length > 0 && (
              <>
                <Head title="Escuchado recientemente" action={() => go({ type: 'history' })} />
                {rows(recent.slice(0, 6), true)}
              </>
            )}
            {s.openMusic && (
              <>
                <Head title="Tendencias" action={() => go({ type: 'trending' })} />
                {picks()}
              </>
            )}
          </>
        )
      case 'explore':
        if (s.offline || !s.openMusic)
          return (
            <>
              <Head title="Tu música" />
              {rows(myTracks.filter((t) => !s.offline || available(t)))}
            </>
          )
        return (
          <>
            <h1>Explorar</h1>
            <Head title="Mezclas por género" />
            {mixes()}
            <Head title="Tendencias" />
            {trend.length ? rows(list(trend)) : picks()}
          </>
        )
      case 'open-library':
        return groupView('Grabaciones abiertas', starterMusic, {}, 'Catálogo abierto')
      case 'search':
        return searchView()
      case 'mix':
        return page.failed
          ? offline(() => loadMix(page.i))
          : page.ids
            ? groupView(
                genres[page.i],
                list(page.ids),
                { title: genres[page.i], art: mixArt(page.i), artist: 'Catálogo abierto' },
                'Mezcla',
              )
            : loading
      case 'artist':
        return artistView()
      case 'remote':
        if (page.failed) return offline(() => openAlbum(page.a))
        if (!page.ids) return loading
        return (
          <>
            {groupView(
              page.a.title,
              list(page.ids).filter((t) => !s.clean || !t.explicit),
              page.a,
              page.a.type,
            )}
            {moreGroup()}
          </>
        )
      case 'album':
        return groupView(page.a.title, list(page.a.ids), page.a, 'Álbum')
      case 'playlist':
        return pageList
          ? groupView(pageList.title, list(pageList.ids), pageList)
          : empty('Playlist eliminada', '', () => go(home), 'Volver al inicio')
      case 'trending':
        return (
          <>
            <h1>Tendencias</h1>
            {trend.length ? rows(list(trend)) : picks()}
          </>
        )
      case 'queue':
        return (
          <>
            <div className="split">
              <h1>Cola de reproducción</h1>
              <button className="soft" disabled={!hasTrack} onClick={() => patch({ queue: [current.id], index: 0 })}>
                Vaciar cola
              </button>
            </div>
            {rows(queue, false, true)}
          </>
        )
      case 'likes':
        return likes.length
          ? groupView('Favoritos', likes, { title: 'Favoritos' }, 'Tu biblioteca')
          : empty(
              'Tus favoritos',
              'Pulsa el corazón de una canción para tenerla aquí.',
              focusSearch,
              'Buscar música',
              Heart,
            )
      case 'stats': {
        const top = Object.entries(s.playCounts)
          .map(([id, count]) => ({ track: byId(id), count }))
          .filter((item) => playable(item.track))
          .sort((a, b) => b.count - a.count)
          .slice(0, 12)
        return (
          <>
            <h1>Estadísticas</h1>
            <p>Reproducciones iniciadas en este dispositivo desde la versión 1.6.</p>
            {top.length ? (
              <div className="topTracks">
                {top.map(({ track, count }) => (
                  <button key={track.id} onClick={() => playSet([track])}>
                    <Cover item={track} />
                    <span className="info">
                      <b>{track.title}</b>
                      <small>{track.artist}</small>
                    </span>
                    <span>
                      {count} {count === 1 ? 'reproducción' : 'reproducciones'}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              empty('Sin estadísticas todavía', 'Las canciones que inicies aparecerán aquí.')
            )}
          </>
        )
      }
      case 'history':
        return recent.length ? (
          <>
            <div className="split">
              <h1>Historial</h1>
              <button className="soft" onClick={() => go({ type: 'stats' })}>
                <ChartNoAxesColumnIncreasing /> Estadísticas
              </button>
              <button className="soft" onClick={() => patch({ history: [], playCounts: {} })}>
                Borrar historial
              </button>
            </div>
            {rows(recent)}
          </>
        ) : (
          empty('Todavía no has escuchado nada', '', () => go(home), 'Ir al inicio', History)
        )
      case 'downloads':
        return (
          <>
            <h1>Descargas</h1>
            {!!s.albums.length && (
              <>
                <Head title="Álbumes guardados" />
                {albumCards(s.albums, toAlbum)}
              </>
            )}
            <Head title="Canciones guardadas" />
            {downloads.length
              ? rows(downloads)
              : empty(
                  'Música para llevar',
                  'Abre el menú de una canción con el icono de descarga para guardarla. También puedes importar tus propios álbumes.',
                  () => open({ type: 'import' }),
                  'Importar música',
                  Download,
                )}
            <Head title="Caché temporal" action={() => open({ type: 'settings' })} text="Gestionar" />
            {cached.length ? (
              rows(cached)
            ) : (
              <p>
                Las pistas MP3 con descarga habilitada se guardarán aquí al escucharlas si activas la caché.
              </p>
            )}
            <Head title="En el dispositivo" />
            {albumCards([...byAlbum.values()], toAlbum)}
          </>
        )
      case 'library':
        return (
          <>
            <div className="split">
              <h1>Tu biblioteca</h1>
              <button className="primary" onClick={() => open({ type: 'import' })}>
                <Plus />
                Añadir
              </button>
            </div>
            <div className="filters">
              {['Todo', 'Guardados', 'Álbumes', 'Playlists', 'Canciones', 'Referencias'].map((f) => (
                <button key={f} className={filter === f ? 'chosen' : ''} onClick={() => choose(f)}>
                  {f}
                </button>
              ))}
            </div>
            {['Todo', 'Guardados'].includes(filter) && (
              <>
                {!!s.pins.length && (
                  <>
                    <Head title="Artistas, álbumes y playlists guardados" />
                    {albumCards(s.pins, (a) => (a.type === 'Artista' ? openArtist(a) : openAlbum(a)))}
                  </>
                )}
                {!!shelfTracks.length && (
                  <>
                    <Head title="Canciones guardadas" />
                    {rows(
                      filterMusic(
                        shelfTracks,
                        collectionQuery,
                        s.collectionSort,
                        s.offline || collectionOffline,
                      ),
                    )}
                  </>
                )}
                {filter === 'Guardados' &&
                  !shelfTracks.length &&
                  !s.pins.length &&
                  empty(
                    'Guarda tu música',
                    'Usa el botón + junto a una canción o pulsa Guardar en un álbum o artista.',
                    focusSearch,
                    'Buscar',
                  )}
              </>
            )}
            {['Todo', 'Álbumes'].includes(filter) && (
              <>
                <Head title="Álbumes" />
                {albumCards(albums, toAlbum)}
              </>
            )}
            {['Todo', 'Playlists'].includes(filter) && (
              <>
                <Head title="Playlists" text="Crear playlist" action={() => editPlaylist()} />
                <div className="collectionTools">
                  <button className="soft" onClick={() => backupPicker.current.click()}>
                    <Import /> Importar copia de playlists
                  </button>
                  {!!playlists.length && (
                    <button className="soft" onClick={() => exportLists(playlists)}>
                      <Download /> Exportar playlists
                    </button>
                  )}
                </div>
                {playlists.length ? (
                  albumCards(playlists, (p) => go({ type: 'playlist', key: p.key }))
                ) : (
                  <button className="emptyBtn" onClick={() => editPlaylist()}>
                    <Plus />
                    Crear tu primera playlist
                  </button>
                )}
              </>
            )}
            {filter === 'Referencias' && (
              <>
                <Head title="Enlaces y fichas guardadas" />
                <p>Usa una referencia para buscar una grabación disponible.</p>
                {referenceTracks.length ? (
                  <div className="linkGrid">
                    {referenceTracks.map((t) => (
                      <button className="linkSong" key={t.id} onClick={() => findMusic(t)}>
                        <Cover item={t} />
                        <span className="info">
                          <b>{t.title}</b>
                          <small>{t.artist}</small>
                        </span>
                        <Search />
                      </button>
                    ))}
                  </div>
                ) : null}
                <Head title="Enlaces externos" action={focusSearch} text="Pegar enlace" />
                {s.links.length ? (
                  links(s.links)
                ) : (
                  <button className="emptyBtn" onClick={focusSearch}>
                    <Link2 />
                    Añadir un enlace de canción, álbum o playlist
                  </button>
                )}
              </>
            )}
            {['Todo', 'Canciones'].includes(filter) && (
              <>
                <Head title="Canciones" />
                <CollectionTools
                  query={collectionQuery}
                  onQuery={setCollectionQuery}
                  order={s.collectionSort}
                  onOrder={(order) => patch({ collectionSort: order })}
                  onlyOffline={s.offline || collectionOffline}
                  onOffline={setCollectionOffline}
                />
                {rows(
                  filterMusic(
                    unique([
                      ...(s.showLocal ? local : []),
                      ...downloads,
                                        ...(filter === 'Canciones' ? shelfTracks : []),
                    ]),
                    collectionQuery,
                    s.collectionSort,
                    s.offline || collectionOffline,
                  ),
                )}
              </>
            )}
          </>
        )
    }
  }
  function dialog() {
    if (!modal) return null
    const { t, p, a, type } = modal
    const action = (icon, label, fn) => (
      <button className="menu" onClick={fn}>
        {icon}
        {label}
      </button>
    )
    const items = () => {
      switch (type) {
        case 'links':
          return <LinkImport initial={modal.value} submit={importUrls} />
        case 'report':
          return (
            <>
              <h2>Sin importar · {modal.failed.length}</h2>
              <div className="errors">
                {modal.failed.map((file, i) => (
                  <p key={i}>{file}</p>
                ))}
              </div>
              {modal.links && (
                <button className="soft" onClick={() => importText(modal.failed.join('\n'))}>
                  Revisar enlaces
                </button>
              )}
            </>
          )
        case 'metadata':
          return (
            <TrackEditor
              track={t}
              submit={async (song) => {
                try {
                  await writeSong(song)
                  deviceSongs.set(song.id, song)
                  open(null)
                  refresh()
                  notify('Información actualizada')
                } catch {
                  notify('No se pudieron guardar los cambios')
                }
              }}
            />
          )
        case 'import':
          return (
            <>
              <h2>Añadir música</h2>
              <label className="split">
                Destino
                <select
                  aria-label="Destino"
                  value={modal.dest || ''}
                  onChange={(e) => open({ ...modal, dest: e.target.value })}
                >
                  <option value="">Tu biblioteca</option>
                  <option value="new">Nueva playlist</option>
                  {playlists.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
              {modal.files ? (
                <button
                  className="primary"
                  onClick={() => {
                    open(null)
                    importFiles(modal.files, modal.dest || null)
                  }}
                >
                  Importar archivos compartidos ({modal.files.length})
                </button>
              ) : (
                action(<FileMusic />, 'Importar archivos', () => {
                  importTo.current = modal.dest
                  open(null)
                  fileInput.current.click()
                })
              )}
              {!android &&
                action(<FolderPlus />, 'Importar una carpeta', () => {
                  importTo.current = modal.dest
                  open(null)
                  dirInput.current.click()
                })}
              {!modal.files &&
                !modal.dest &&
                action(<ListMusic />, 'Importar playlist CSV', () => {
                  open(null)
                  csvPicker.current.click()
                })}
              {!modal.files && !modal.dest && action(<Link2 />, 'Importar enlaces', () => importText())}
              <p>
                Los archivos se copian al almacenamiento privado de la app. Se agrupan por álbum y conservan
                su formato original.
              </p>
            </>
          )
        case 'versions':
          return (
            <Versions
              track={t}
              options={modal.options}
              settings={s}
              local={Array.from(deviceSongs.values())}
              select={(choice) => chooseVersion(t, choice)}
            />
          )
        case 'sleep':
          return (
            <>
              <h2>Temporizador</h2>
              {sleep ? (
                <p>
                  La reproducción se pausará en <SleepCountdown end={sleep} /> min.
                </p>
              ) : (
                <p>Elige cuándo pausar la música.</p>
              )}
              <div className="filters">
                {[5, 10, 15, 30, 45, 60, 90].map((minutes) => (
                  <button
                    key={minutes}
                    onClick={() => {
                      setSleep(Date.now() + minutes * 60000)
                      open(null)
                    }}
                  >
                    {minutes} min
                  </button>
                ))}
              </div>
              {sleep > 0 && (
                <button
                  className="soft"
                  onClick={() => {
                    setSleep(0)
                    open(null)
                  }}
                >
                  Cancelar temporizador
                </button>
              )}
            </>
          )
        case 'lyrics': {
          const track = t || current
          return (
            <Lyrics
              key={track.id}
              track={track}
              raw={s.lyrics[track.id] || ''}
              allowLookup={s.onlineLyrics && !s.offline && !privateSession}
              onFile={(text) => {
                if (ref.current.lyrics[track.id]) return
                const lyrics = { ...ref.current.lyrics, [track.id]: text.slice(0, maxLyrics) }
                if (JSON.stringify(lyrics).length > 600000) {
                  notify('Límite de letras guardadas alcanzado')
                  return
                }
                patch({ lyrics })
                notify('Archivo de letra guardado')
              }}
              readTime={() => (track.id === current.id ? position() : 0)}
              onSeek={(at) =>
                track.id === current.id
                  ? seekTo(at)
                  : notify('Reproduce esta canción para saltar a una línea')
              }
            />
          )
        }
        case 'arrange': {
          const pNow = s.playlists.find((x) => x.key === p.key)
          const tracks = list(pNow?.ids || []).filter(playable)
          const move = (t, to) => {
            const order = pNow.ids.slice()
            const from = order.indexOf(t.id),
              dest = order.indexOf(tracks[to].id)
            ;[order[from], order[dest]] = [order[dest], order[from]]
            patch({
              playlists: s.playlists.map((x) => (x.key === pNow.key ? { ...x, ids: order } : x)),
              playlistSort: 'original',
            })
          }
          return (
            <>
              <h2>Reordenar playlist</h2>
              {tracks.length ? (
                <div className="arrangeRows">
                  {tracks.map((t, i) => (
                    <div key={t.id} className="split">
                      <span className="info">
                        <b>{t.title}</b>
                        <small>{t.artist}</small>
                      </span>
                      <Icon
                        label={'Subir ' + t.title}
                        icon={ArrowUp}
                        disabled={i === 0}
                        onClick={() => move(t, i - 1)}
                      />
                      <Icon
                        label={'Bajar ' + t.title}
                        icon={ArrowDown}
                        disabled={i === tracks.length - 1}
                        onClick={() => move(t, i + 1)}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <p>Añade canciones completas antes de reordenar.</p>
              )}
            </>
          )
        }
        case 'options':
          return (
            <>
              <div className="song">
                <Cover item={t} />
                <div className="info">
                  <b>{t.title}</b>
                  <small>
                    {t.artist} · {sourceOf(t)}
                  </small>
                </div>
              </div>
              {(t.source === 'youtube' || sample(t)) &&
                action(<Search />, 'Buscar audio disponible', () => findMusic(t))}
              {remote(t) &&
                action(
                  <Bookmark />,
                  s.shelf.includes(t.id) ? 'Quitar de Guardados' : 'Guardar en la biblioteca',
                  () => {
                    toggleSong(t)
                    open(null)
                  },
                )}
              {t.source === 'openverse' &&
                action(<Music2 />, 'Ver artista', () =>
                  openArtist({
                    source: 'openverse',
                    title: t.artist,
                    key: 'ov-artist:' + normalize(t.artist),
                    type: 'Artista',
                    art: t.art,
                    artist: 'Catálogo abierto',
                  }),
                )}
              {t.performer &&
                action(<Music2 />, 'Ver artista', () =>
                  openArtist(performer(t.performer, t.artist, '', t.source)),
                )}
              {sample(t) &&
                t.albumId &&
                action(<Disc3 />, 'Ver álbum', async () => {
                  try {
                    openAlbum(await catalogItem('album', t.albumId))
                  } catch {
                    notify('Álbum no disponible')
                  }
                })}
              {t.source === 'local' &&
                action(<PenLine />, 'Editar información', () => open({ type: 'metadata', t }))}
              {playable(t) &&
                action(<ListPlus />, 'Reproducir a continuación', () => {
                  const state = ref.current
                  const queue = state.queue.slice()
                  queue.splice(state.index + 1, 0, t.id)
                  patch({ queue })
                  open(null)
                  notify('Puesta a continuación')
                })}
              {playable(t) && action(<FileText />, 'Ver letra', () => open({ type: 'lyrics', t }))}
              {playable(t) &&
                action(<ListPlus />, 'Añadir a la cola', () => {
                  patch({ queue: [...s.queue, t.id] })
                  open(null)
                  notify('Añadida a la cola')
                })}
              {action(<ListMusic />, 'Añadir a playlist', () => open({ type: 'add', t }))}
              {page.type === 'playlist' &&
                pageList &&
                action(<X />, 'Quitar de esta playlist', () => {
                  patch({
                    playlists: playlists.map((pl) =>
                      pl === pageList ? { ...pl, ids: pl.ids.filter((id) => id !== t.id) } : pl,
                    ),
                  })
                  open(null)
                })}
              {canSave(t) &&
                !saved(t) &&
                action(<Download />, 'Guardar sin conexión', () => {
                  open(null)
                  saveGroup([t])
                })}
              {t.source === 'local' &&
                action(<Disc3 />, 'Ver álbum', () => toAlbum(byAlbum.get(albumKey(t))))}
              {t.source === 'openverse' && (
                <div className="sourceCredit">
                  <a className="menu" href={t.link} target="_blank" rel="noreferrer">
                    <ArrowUpRight /> Créditos de la grabación
                  </a>
                  <a className="menu" href={t.license} target="_blank" rel="noreferrer">
                    <ArrowUpRight /> Licencia {t.licenseName}
                  </a>
                </div>
              )}
              {t.source === 'audius' && (
                <a className="menu" href={t.link} target="_blank" rel="noreferrer">
                  <ArrowUpRight />
                  Abrir en {nameOf(t)}
                </a>
              )}
              {sample(t) && (
                <>
                  <a
                    className="menu"
                    target="_blank"
                    rel="noreferrer"
                    href={t.link || ('https://open.spotify.com/search/' + encodeURIComponent(t.artist + ' ' + t.title))}
                  >
                    <ArrowUpRight />
                    Abrir ficha original
                  </a>
                  <p>
                    ALOMS busca la grabación por título, artista y duración. Puedes elegir otra versión si lo
                    prefieres.
                  </p>
                </>
              )}
              {t.source === 'openverse' && !canSave(t) && (
                <p>Esta grabación está disponible para escuchar en línea.</p>
              )}
              {!!t.bytes &&
                action(<Trash2 />, t.source === 'local' ? 'Eliminar copia local' : 'Quitar descarga', () =>
                  open({ type: 'delete', t }),
                )}
            </>
          )
        case 'add':
          return (
            <>
              <h2>Añadir a playlist</h2>
              {action(<Plus />, 'Crear playlist', () => editPlaylist(null, t))}
              {playlists.map((p) => (
                <button key={p.key} className="menu" onClick={() => addPlaylist(p, t)}>
                  {p.ids.includes(t.id) ? <Check /> : <ListMusic />}
                  {p.title}
                </button>
              ))}
            </>
          )
        case 'edit':
          return (
            <form onSubmit={submitPlaylist}>
              <h2>{p ? 'Editar nombre' : 'Nueva playlist'}</h2>
              <input
                placeholder="Nombre de la playlist"
                value={name}
                onChange={(e) => rename(e.target.value)}
                autoFocus
                maxLength="70"
              />
              <button className="primary" disabled={!name.trim()}>
                Guardar
              </button>
            </form>
          )
        case 'delete':
          return (
            <>
              <h2>Quitar «{t.title}»</h2>
              <p>Eliminarás la copia de esta app y liberarás {size(t.bytes)}.</p>
              <button className="primary" onClick={() => cleanup(t)}>
                Quitar copia
              </button>
            </>
          )
        case 'deleteList':
          return (
            <>
              <h2>Eliminar «{p.title}»</h2>
              <p>Se eliminará esta playlist de la biblioteca.</p>
              <button
                className="primary"
                onClick={() => {
                  patch({ playlists: playlists.filter((pl) => pl !== p) })
                  go({ type: 'library' })
                }}
              >
                Eliminar playlist
              </button>
            </>
          )
        case 'deleteAlbum':
          return (
            <>
              <h2>Quitar «{a.title}»</h2>
              <p>Se eliminarán las descargas que solo pertenezcan a este álbum.</p>
              <button
                className="primary"
                onClick={() => {
                  const remaining = s.albums.filter((al) => al.key !== a.key)
                  patch({ albums: remaining })
                  discard(
                    list(a.ids).filter((t) => remote(t) && !remaining.some((al) => al.ids.includes(t.id))),
                  )
                  go({ type: 'downloads' })
                }}
              >
                Quitar álbum
              </button>
            </>
          )
        case 'settings':
          return (
            <Preferences
              s={s}
              patch={patch}
              local={local}
              downloads={downloads}
              cached={cached}
              clearCache={() => {
                discard(cached)
                notify('Caché vaciada')
              }}
              setCache={(cache) => {
                patch({ cache })
                trimCache()
              }}
              sleep={sleep}
              setSleep={setSleep}
              reconnect={retry}
              desktop={windowsDeck}
              startupMode={startupMode}
              setStartupMode={(mode) => channel().postMessage('window:startup:' + mode)}
              privateSession={privateSession}
              setPrivateSession={(value) => {
                privateRef.current = value
                setPrivateSession(value)
              }}
              importLocal={() => open({ type: 'import' })}
              measurement={measurement?.id === current.id ? measurement : null}
              currentFormat={
                available(current) ? current.audioFormat : formatNow || current.audioFormat
              }
            />
          )
      }
    }
    return (
      <div
        className="shade"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) open(null)
        }}
      >
        <div className={'dialog ' + (type === 'settings' ? 'wide' : '')} role="dialog" aria-modal="true">
          <Icon icon={X} label="Cerrar" cls="close" onClick={() => open(null)} />
          {items()}
        </div>
      </div>
    )
  }
  function spotifyView() {
    if (!spotify) return
    const included = s.links.some((l) => l.id === spotify.id)
    return (
      <section className={'spotify ' + (collapsed ? 'collapsed' : '')}>
        <div className="split">
          <button onClick={() => collapse(!collapsed)}>
            <Link2 />
            Enlace musical
          </button>
          <div className="actions">
            <Icon
              label={included ? 'Quitar de la biblioteca' : 'Guardar enlace en la biblioteca'}
              icon={included ? CircleCheck : Bookmark}
              active={included}
              onClick={() => {
                patch({
                  links: included ? s.links.filter((l) => l.id !== spotify.id) : [spotify, ...s.links],
                })
                notify(included ? 'Enlace eliminado' : 'Enlace guardado en Tu biblioteca')
              }}
            />
            <Icon
              label={collapsed ? 'Mostrar ficha' : 'Minimizar'}
              icon={collapsed ? Maximize2 : ChevronDown}
              onClick={() => collapse(!collapsed)}
            />
            <Icon label="Cerrar ficha" icon={X} onClick={() => setSpotify(null)} />
          </div>
        </div>
        {spotify.type === 'track' && spotify.title && (
          <div className="spotifyFull">
            <p>{spotify.title}</p>
            {fullButton(spotify)}
          </div>
        )}
        <a target="_blank" href={spotify.url} rel="noreferrer">
          Abrir sitio original <ArrowUpRight />
        </a>
      </section>
    )
  }
  return (
    <DataSaver.Provider value={s.dataSaver}>
      <div
        style={{ '--accent': s.accent }}
        data-covers={s.showCovers ? 'on' : 'off'}
        className={
          'shell ' +
          (expanded ? 'enlarged ' : '') +
          (s.compact ? 'dense ' : '') +
          (page.type === 'search' ? 'searching' : page.type === 'videos' ? 'video-view' : '')
        }
        onDragOver={(e) => {
          e.preventDefault()
          dragging(true)
        }}
        onDrop={dropped}
      >
        <input
          type="file"
          hidden
          ref={backupPicker}
          accept=".json,application/json"
          onChange={(event) => {
            restoreLists(event.target.files[0])
            event.target.value = ''
          }}
        />
        <input
          type="file"
          hidden
          ref={csvPicker}
          accept=".csv,text/csv"
          onChange={(event) => {
            importRi(event.target.files[0])
            event.target.value = ''
          }}
        />
        <input
          type="file"
          hidden
          ref={fileInput}
          accept="audio/*,.mp3,.wav,.flac,.m4a,.ogg,.opus,.aac"
          multiple
          onChange={(e) => {
            importFiles(Array.from(e.target.files))
            e.target.value = ''
          }}
        />
        <input
          type="file"
          hidden
          ref={dirInput}
          webkitdirectory=""
          multiple
          onChange={(e) => {
            importFiles(Array.from(e.target.files))
            e.target.value = ''
          }}
        />
        <aside>
          <button className="logo" onClick={() => go(home)}>
            <img src="icon.png" alt="" />
            <span>
              ALOMS<em>MUSIC</em>
            </span>
          </button>
          <nav>
            {nav('home', 'Inicio', House)}
            {nav('explore', 'Explorar', Compass)}
            {nav('videos', 'Vídeos', Film)}
            {nav('library', 'Tu biblioteca', LibraryBig)}
          </nav>
          <div className="sub">Colección</div>
          <nav>
            {nav('likes', 'Favoritos', Heart)}
            {nav('downloads', 'Descargas', Download)}
            {nav('history', 'Historial', History)}
          </nav>
          <div className="divider" />
          <div className="sub">
            Mis playlists
            <Icon icon={Plus} label="Nueva playlist" onClick={() => editPlaylist()} />
          </div>
          <div className="playlists">
            {playlists.length ? (
              playlists.map((p) => (
                <button
                  className={'nav ' + (p.key === page.key ? 'active' : '')}
                  key={p.key}
                  onClick={() => go({ type: 'playlist', key: p.key })}
                >
                  <ListMusic />
                  <b>{p.title}</b>
                </button>
              ))
            ) : (
              <button className="nav create" onClick={() => editPlaylist()}>
                <Plus />
                Crear playlist
              </button>
            )}
          </div>
          <button className="nav settings" onClick={() => open({ type: 'settings' })}>
            <Settings2 />
            Ajustes
          </button>
        </aside>
        <div className="center">
          <header>
            <div className="arrows">
              <Icon label="Atrás" icon={ChevronLeft} disabled={!pos.current} onClick={() => travel(-1)} />
              <Icon
                label="Adelante"
                icon={ChevronRight}
                disabled={pos.current >= history.current.length - 1}
                onClick={() => travel(1)}
              />
            </div>
            <button className="mobileLogo" onClick={() => go(home)}>
              <img src="icon.png" alt="" />
              ALOMS <em>MUSIC</em>
            </button>
            <form className="search" onSubmit={submitSearch}>
              <Search />
              <input
                ref={input}
                enterKeyHint="search"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                value={text}
                placeholder="Buscar música o pegar un enlace"
                aria-label="Buscar música o pegar un enlace"
                onFocus={() => {
                  if (page.type !== 'search' && !text) go({ type: 'search' })
                }}
                onChange={(e) => searchFor(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') input.current.blur()
                }}
              />
              {text ? (
                <Icon
                  label="Borrar búsqueda"
                  icon={X}
                  onClick={(e) => {
                    e.preventDefault()
                    searchFor('')
                    input.current.focus()
                  }}
                />
              ) : (
                <kbd>Ctrl K</kbd>
              )}
            </form>
            <div className="tools">
              <button className="import" onClick={() => open({ type: 'import' })}>
                <Plus />
                <span>Importar</span>
              </button>
              <button className="avatar" title="Ajustes" onClick={() => open({ type: 'settings' })}>
                AM
              </button>
            </div>
          </header>
          <main ref={main}>
            <div className="content">{body()}</div>
          </main>
        </div>
        <footer
          data-theme={s.playerTheme}
          data-play={s.playShape}
          data-timeline={s.progressStyle}
          className={expanded ? 'expanded' : ''}
        >
          {expanded &&
            s.playerTheme === 'cover' &&
            current.art &&
            (!s.dataSaver || !current.art.startsWith('https://')) && (
              <img className="albumBackdrop" alt="" src={current.art} />
            )}
          {expanded && (
            <div className="split now">
              <Icon label="Minimizar" icon={ChevronDown} onClick={() => expand(false)} />
              <button className="nowSettings" onClick={() => open({ type: 'settings' })}>
                Sonando ahora <Settings2 />
              </button>
              <Icon label="Opciones" icon={Ellipsis} disabled={!hasTrack} onClick={() => open({ type: 'options', t: current })} />
            </div>
          )}
          <div className="song">
            <button className="songOpen" onClick={() => expand(!expanded)}>
              <Cover item={current} />
              <span className="info">
                <b>{current.title}</b>
                <small>{current.artist}</small>
              </span>
            </button>
            {hasTrack && heart(current)}
          </div>
          {expanded && s.audioInfo && hasTrack && (
            <button className="audioSpec" onClick={() => open({ type: 'settings' })}>
              <AudioLines />
              {playingFormat || current.audioInfo || (remote(current) ? nameOf(current) : current.format)}
              {formatNow?.hz > 0 && !current.audioFormat && <span>{displayRate(formatNow.hz)}</span>}
              <span>{s.speed}×</span>
            </button>
          )}
          <div className="deck">
            {controls}
            <PlayerRange />
            {expanded && (
              <div className="nowExtras">
                <Icon
                  label="Retroceder 10 segundos"
                  icon={RotateCcw}
                  onClick={() => seekTo(position() - 10)}
                />
                <Icon label="Avanzar 10 segundos" icon={RotateCw} onClick={() => seekTo(position() + 10)} />
                <Icon label="Letra" icon={FileText} disabled={!hasTrack} onClick={() => open({ type: 'lyrics', t: current })} />
                <button
                  type="button"
                  className="icon sleepControl"
                  aria-label="Temporizador"
                  title="Temporizador"
                  onClick={() => open({ type: 'sleep' })}
                >
                  <Clock3 />
                  {!!sleep && <SleepCountdown end={sleep} />}
                </button>
              </div>
            )}
          </div>
          <div className="tools">
            <Icon
              label="Cola de reproducción"
              icon={ListMusic}
              active={page.type === 'queue'}
              onClick={() => go({ type: 'queue' })}
            />
            <div className="volume">
              <Icon
                icon={muted || !s.volume ? VolumeX : Volume2}
                label="Silenciar o activar sonido"
                onClick={() => {
                  audio.muted = !audio.muted
                  mute(audio.muted)
                }}
              />
              <input
                aria-label="Volumen"
                type="range"
                min="0"
                max="1"
                step=".01"
                value={muted ? 0 : s.volume}
                style={{ '--progress': 100 * (muted ? 0 : s.volume) + '%' }}
                onChange={(e) => {
                  audio.muted = false
                  mute(false)
                  patch({ volume: +e.target.value })
                }}
              />
            </div>
            <Icon
              icon={expanded ? ChevronDown : Maximize2}
              label={expanded ? 'Cerrar vista' : 'Ampliar reproductor'}
              onClick={() => expand(!expanded)}
            />
          </div>
        </footer>
        <nav className="mobile">
          {nav('home', 'Inicio', House)}
          <button className={'nav ' + (page.type === 'search' ? 'active' : '')} onClick={focusSearch}>
            <Search />
            Buscar
          </button>
          {nav('videos', 'Vídeos', Film)}
          {nav('library', 'Biblioteca', LibraryBig)}
          {nav('likes', 'Favoritos', Heart)}
          {nav('downloads', 'Descargas', Download)}
        </nav>
        {spotifyView()}
        {dialog()}
        {(toast || pending) && (
          <div className="toast" role="status">
            {pending && <LoaderCircle className="spin" />}
            {pending || toast}
          </div>
        )}
        {drag && (
          <div className="drop" onDragLeave={() => dragging(false)}>
            <Import />
            Suelta los archivos de música o vídeo aquí
          </div>
        )}
      </div>
    </DataSaver.Provider>
  )
}
window.addEventListener('message', (e) => {
  if (e.ports.length && e.data === 'am-ready' && (e.source === null || e.source === window)) {
    window.androidPort = e.ports[0]
    window.androidPort.onmessage = (event) => {
      if (typeof event.data !== 'string') return
      if (androidDeck && event.data.startsWith('deck:')) {
        platformAudio.receive(JSON.parse(event.data.slice(5)))
        return
      }
      if (window.amLink) window.amLink(event.data)
      else window.pendingAlomsLink = event.data
    }
  }
})
window.alomsAcceptPort = true
createRoot(document.querySelector('#root')).render(<App />)
