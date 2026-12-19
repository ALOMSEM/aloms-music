import React, { useState } from 'react'
import {
  Check,
  Trash2,
  LoaderCircle,
  Clock3,
  Headphones,
  AudioLines,
  Search,
  LibraryBig,
  HardDrive,
  Palette,
  Shield,
  FolderOpen,
} from 'lucide-react'
import { detectLinks } from './catalog'
import { size } from './library'
import { downloadOptions, sampleRates, displayRate } from './audioQuality'
import { bands, bandLabel, normalizeBands, presets } from './equalizer'
function Switch({ label, detail, value, set }) {
  return (
    <button className="pref" role="switch" aria-checked={!!value} onClick={() => set(!value)}>
      <span>
        {label}
        {detail && <small>{detail}</small>}
      </span>
      <i />
    </button>
  )
}
function AudioReadout({ recording }) {
  const values = recording
    ? [
        recording.codec?.replace('audio/', '').toUpperCase(),
        recording.hz > 0 && displayRate(recording.hz),
        recording.kbps > 0 && recording.kbps + ' kb/s',
        recording.bits > 0 && recording.bits + ' bits',
        recording.channels > 0 &&
          (recording.channels === 2
            ? 'Estéreo'
            : recording.channels === 1
              ? 'Mono'
              : recording.channels + ' canales'),
        recording.lossless && 'Sin pérdida',
      ].filter(Boolean)
    : []
  return (
    <div className="audioReadout">
      <strong>Grabación actual</strong>
      <p>{values.length ? values.join(' · ') : 'La fuente aún no ha comunicado el formato.'}</p>
      <small>
        Son los datos del archivo o flujo. La frecuencia de salida depende del dispositivo de audio.
      </small>
    </div>
  )
}
export function Preferences({
  s,
  patch,
  local,
  downloads,
  cached,
  clearCache,
  setCache,
  sleep,
  setSleep,
  reconnect,
  desktop,
  startupMode,
  setStartupMode,
  privateSession,
  setPrivateSession,
  importLocal,
  measurement,
  currentFormat,
}) {
  const [tab, select] = useState('Reproducción')
  const total = (ts) => size(ts.reduce((n, t) => n + t.bytes, 0))
  const toggle = (key, label, detail) => (
    <Switch
      label={label}
      detail={detail}
      value={s[key]}
      set={(value) => {
        patch({ [key]: value })
        if ((key === 'offline' && !value) || (key === 'openMusic' && value)) reconnect()
      }}
    />
  )
  const categories = {
    Reproducción: Headphones,
    Audio: AudioLines,
    Ecualizador: AudioLines,
    Apariencia: Palette,
    'Archivos locales': FolderOpen,
    Almacenamiento: HardDrive,
    Búsqueda: Search,
    Biblioteca: LibraryBig,
    Privacidad: Shield,
    ...(desktop ? { 'Inicio y ventana': HardDrive } : {}),
  }
  return (
    <div className="preferences">
      <h2>Ajustes</h2>
      <div className="settingsGrid">
        <nav className="settingsNav" aria-label="Secciones de ajustes">
          {Object.entries(categories).map(([t, Icon]) => (
            <button
              key={t}
              aria-current={tab === t ? 'page' : undefined}
              className={tab === t ? 'chosen' : ''}
              onClick={() => select(t)}
            >
              <Icon /> {t}
            </button>
          ))}
        </nav>
        <section className="settingsContent" aria-label={tab}>
          <h3>{tab}</h3>
          {tab === 'Reproducción' && (
            <>
              {toggle('autoplay', 'Reproducción automática', 'Avanza automáticamente por la cola.')}
              <label className="settingsField">
                <span>
                  Fundido entre canciones{' '}
                  <small>Superpone archivos sin conexión al avanzar por la cola con el motor nativo.</small>
                </span>
                <output>{s.crossfade ? s.crossfade + ' s' : 'Desactivado'}</output>
                <input
                  aria-label="Fundido entre canciones"
                  type="range"
                  min="0"
                  max="12"
                  step="1"
                  value={s.crossfade}
                  onChange={(e) => patch({ crossfade: +e.target.value })}
                />
              </label>
              {toggle(
                'offline',
                'Modo sin conexión',
                'Usa los archivos guardados, las descargas y la música en caché.',
              )}
              {toggle(
                'onlineLyrics',
                'Letras en línea',
                'Al abrir Letra, busca por título, artista, álbum y duración cuando están disponibles.',
              )}
              {toggle(
                'clean',
                'Filtrar contenido explícito',
                'Usa las etiquetas que proporciona cada catálogo.',
              )}
              <label className="split">
                <span>
                  <Clock3 /> Temporizador
                </span>
                <select
                  value={sleep ? 'active' : '0'}
                  onChange={(e) =>
                    setSleep(+e.target.value ? Date.now() + Number(e.target.value) * 60000 : 0)
                  }
                >
                  {!!sleep && (
                    <option value="active" disabled>
                      Hasta las{' '}
                      {new Date(sleep).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
                    </option>
                  )}
                  <option value="0">Desactivado</option>
                  {[5, 10, 15, 30, 45, 60, 90].map((t) => (
                    <option key={t} value={t}>
                      {t} minutos
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {tab === 'Audio' && (
            <>
              <label className="split settingsField">
                <span>
                  Calidad del streaming{' '}
                  <small>
                    El ajuste elige entre los archivos que publica cada grabación. Algunas solo ofrecen una
                    calidad.
                  </small>
                </span>
                <select
                  aria-label="Calidad del streaming"
                  value={s.preferOriginal ? (s.losslessPreference ? 'lossless' : 'original') : 'standard'}
                  onChange={(e) =>
                    patch({
                      preferOriginal: e.target.value !== 'standard',
                      losslessPreference: e.target.value === 'lossless',
                    })
                  }
                >
                  <option value="standard">Estándar</option>
                  <option value="original">Priorizar original</option>
                  <option value="lossless">Preferir sin pérdida</option>
                </select>
              </label>
              {toggle(
                'fallbackQuality',
                'Ajustar la calidad automáticamente',
                'Vuelve al streaming estándar si falla el archivo original.',
              )}
              {toggle(
                'normalizeVolume',
                'Normalizar volumen',
                'Mide el nivel de los archivos del dispositivo para reducir diferencias de volumen entre pistas.',
              )}
              {s.normalizeVolume && (
                <label className="split settingsField">
                  <span>
                    Nivel de volumen
                    <small>
                      {measurement
                        ? 'Nivel medido para la pista actual.'
                        : 'Disponible al reproducir un archivo local compatible.'}
                    </small>
                  </span>
                  <select
                    aria-label="Nivel de volumen"
                    value={s.volumeLevel}
                    onChange={(e) => patch({ volumeLevel: e.target.value })}
                  >
                    <option value="quiet">Bajo</option>
                    <option value="normal">Normal</option>
                    <option value="loud">Alto</option>
                  </select>
                </label>
              )}
              <AudioReadout recording={currentFormat} />
              {toggle(
                'audioInfo',
                'Mostrar información de audio',
                'El reproductor ampliado muestra el formato y los datos disponibles del archivo.',
              )}
              <label className="split">
                Velocidad
                <select
                  aria-label="Velocidad"
                  value={s.speed}
                  onChange={(e) => patch({ speed: Number(e.target.value) })}
                >
                  {[0.5, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2].map((n) => (
                    <option key={n} value={n}>
                      {n}×
                    </option>
                  ))}
                </select>
              </label>
              {/Android/.test(navigator.userAgent) &&
                toggle(
                  'skipSilence',
                  'Omitir silencios',
                  'Adelanta las pausas silenciosas. Está desactivado inicialmente.',
                )}
              {toggle('keepPitch', 'Mantener el tono', 'Conserva el tono de la voz al cambiar la velocidad.')}
              <p>
                Estos controles se aplican al reproductor de ALOMS. En Windows, la conservación del tono
                depende del formato y del motor de audio.
              </p>
            </>
          )}
          {tab === 'Ecualizador' && (
            <>
              {toggle(
                'equalizer',
                'Activar ecualizador',
                desktop
                  ? 'Se aplica al volver a reproducir un archivo local o descargado. Usa el motor de procesamiento de audio.'
                  : 'Se aplica al iniciar la siguiente canción. Después puedes mover las bandas en tiempo real.',
              )}
              {desktop && (
                <p>El fundido usa el motor nativo. Está disponible con el ecualizador desactivado.</p>
              )}
              <label className="split settingsField">
                <span>Preajuste</span>
                <select
                  aria-label="Preajuste del ecualizador"
                  value={
                    Object.keys(presets).find((key) =>
                      presets[key].every((v, i) => v === normalizeBands(s.eqBands)[i]),
                    ) || 'Personalizado'
                  }
                  onChange={(event) => patch({ eqBands: presets[event.target.value] })}
                >
                  <option disabled>Personalizado</option>
                  {Object.keys(presets).map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <div className="eqBands">
                {bands.map((hz, i) => {
                  const gains = normalizeBands(s.eqBands)
                  const gain = gains[i]
                  return (
                    <label key={hz}>
                      <span>{bandLabel(hz)}</span>
                      <input
                        type="range"
                        min="-8"
                        max="8"
                        step="1"
                        value={gain}
                        aria-label={'Ganancia a ' + bandLabel(hz)}
                        onChange={(e) => {
                          gains[i] = Number(e.target.value)
                          patch({ eqBands: gains })
                        }}
                      />
                      <output>
                        {gain > 0 ? '+' : ''}
                        {gain} dB
                      </output>
                    </label>
                  )
                })}
              </div>
              <button type="button" className="soft" onClick={() => patch({ eqBands: presets.Plano })}>
                Restablecer bandas
              </button>
            </>
          )}
          {tab === 'Búsqueda' && (
            <>
              {toggle(
                'openMusic',
                'Catálogo abierto',
                'Encuentra grabaciones completas publicadas con licencia abierta.',
              )}
              {toggle(
                'catalogReferences',
                'Fichas de catálogo',
                'Incluye títulos, artistas y álbumes de referencia para buscar grabaciones completas.',
              )}
              {toggle(
                'rememberTerms',
                'Recordar búsquedas',
                'Guarda las diez últimas búsquedas en este dispositivo.',
              )}
              <button className="soft" disabled={!s.terms.length} onClick={() => patch({ terms: [] })}>
                <Trash2 />
                Borrar búsquedas recientes
              </button>
            </>
          )}
          {tab === 'Inicio y ventana' && (
            <>
              <label className="split settingsField">
                <span>Abrir ALOMS al iniciar Windows</span>
                <select
                  aria-label="Abrir ALOMS al iniciar Windows"
                  value={startupMode}
                  onChange={(e) => setStartupMode(e.target.value)}
                >
                  <option value="off">No</option>
                  <option value="normal">Sí</option>
                  <option value="minimized">Minimizado</option>
                </select>
              </label>
              {toggle(
                'closeToTray',
                'Mantener la música al cerrar la ventana',
                'ALOMS queda en el área de notificación. Allí puedes volver a abrirlo o salir.',
              )}
            </>
          )}
          {tab === 'Archivos locales' && (
            <>
              {toggle(
                'showLocal',
                'Mostrar archivos locales',
                'Muestra los archivos importados en la biblioteca y la búsqueda.',
              )}
              <button className="soft" onClick={importLocal}>
                <FolderOpen /> Importar música del dispositivo
              </button>
              <p>
                {local.length} archivos · {total(local)}
              </p>
            </>
          )}
          {tab === 'Privacidad' && (
            <>
              <Switch
                label="Sesión privada"
                value={privateSession}
                set={setPrivateSession}
                detail="Pausa el historial y las estadísticas hasta que cierres ALOMS o desactives la sesión."
              />
              {toggle(
                'rememberTerms',
                'Recordar búsquedas',
                'Guarda las diez últimas búsquedas en este dispositivo.',
              )}
              <button className="soft" disabled={!s.terms.length} onClick={() => patch({ terms: [] })}>
                <Trash2 /> Borrar búsquedas recientes
              </button>
            </>
          )}
          {tab === 'Biblioteca' && (
            <>
              {toggle(
                'activity',
                'Historial de escucha',
                'Muestra en Inicio las canciones que has escuchado.',
              )}
              <button
                className="soft"
                disabled={!s.history.length}
                onClick={() => patch({ history: [], playCounts: {} })}
              >
                <Trash2 />
                Borrar historial
              </button>
              <p>
                {local.length} archivos importados · {s.playlists.length} playlists · {s.likes.length}{' '}
                favoritos
              </p>
            </>
          )}
          {tab === 'Almacenamiento' && (
            <>
              {toggle(
                'dataSaver',
                'Ahorro de datos',
                'Omite portadas y miniaturas en línea, prioriza el audio estándar y pausa la caché automática.',
              )}
              <label className="split settingsField">
                <span>
                  Calidad de descarga{' '}
                  <small>Las copias MP3 se crean a partir de grabaciones con una licencia compatible.</small>
                </span>
                <select
                  aria-label="Calidad de descarga"
                  value={s.downloadMode}
                  onChange={(e) => patch({ downloadMode: e.target.value })}
                >
                  {Object.entries(downloadOptions)
                    .sort(([a], [b]) => (a === 'original' ? -1 : b === 'original' ? 1 : +a - +b))
                    .map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                </select>
              </label>
              {s.downloadMode !== 'original' && (
                <label className="split settingsField">
                  <span>
                    Frecuencia de la copia MP3{' '}
                    <small>La frecuencia del archivo se conserva al elegir Original.</small>
                  </span>
                  <select
                    aria-label="Frecuencia de la copia MP3"
                    value={s.downloadRate}
                    onChange={(e) => patch({ downloadRate: Number(e.target.value) })}
                  >
                    {sampleRates.map((rate) => (
                      <option key={rate} value={rate}>
                        {displayRate(rate)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="split">
                <span>Archivos importados</span>
                {total(local)}
              </div>
              <div className="split">
                <span>Descargas</span>
                {total(downloads)}
              </div>
              <div className="split">
                <span>Caché de audio</span>
                {total(cached)}
              </div>
              {toggle(
                'cacheAuto',
                'Caché automática',
                'Guarda temporalmente copias que permiten las licencias de sus grabaciones.',
              )}
              <label className="split">
                Límite de caché
                <select value={s.cache} onChange={(e) => setCache(+e.target.value)}>
                  {[0, 128, 256, 512, 1024, 2048, 4096].map((n) => (
                    <option key={n} value={n}>
                      {n ? n + ' MB' : 'Desactivada'}
                    </option>
                  ))}
                </select>
              </label>
              <button className="soft" disabled={!cached.length} onClick={clearCache}>
                <Trash2 />
                Vaciar caché
              </button>
            </>
          )}
          {tab === 'Apariencia' && (
            <>
              {toggle(
                'autoExpand',
                'Abrir Sonando ahora al reproducir',
                'Amplía el reproductor al elegir una canción.',
              )}
              {toggle(
                'showCovers',
                'Mostrar portadas en las listas',
                'Muestra miniaturas junto al nombre de las canciones.',
              )}
              <p>Color de los controles</p>
              <div className="swatches">
                {Object.entries({
                  Lima: '#c1fb55',
                  Cielo: '#75daff',
                  Coral: '#ff9286',
                  Lila: '#c5a5ff',
                  Ámbar: '#ffcd63',
                }).map(([label, accent]) => (
                  <button
                    key={label}
                    style={{ background: accent }}
                    aria-label={label}
                    aria-pressed={s.accent === accent}
                    onClick={() => patch({ accent })}
                  >
                    {s.accent === accent && <Check />}
                  </button>
                ))}
              </div>
              <label className="split">
                Fondo del reproductor
                <select value={s.playerTheme} onChange={(e) => patch({ playerTheme: e.target.value })}>
                  <option value="cover">Portada difuminada</option>
                  <option value="midnight">Medianoche</option>
                  <option value="color">Color del tema</option>
                  <option value="black">Negro puro</option>
                </select>
              </label>
              <label className="split">
                Botón de reproducción
                <select value={s.playShape} onChange={(e) => patch({ playShape: e.target.value })}>
                  <option value="circle">Círculo</option>
                  <option value="square">Cuadrado</option>
                  <option value="pill">Alargado</option>
                </select>
              </label>
              <label className="split">
                Barra de progreso
                <select value={s.progressStyle} onChange={(e) => patch({ progressStyle: e.target.value })}>
                  <option value="standard">Normal</option>
                  <option value="slim">Fina</option>
                  <option value="wide">Gruesa</option>
                </select>
              </label>
              {toggle('compact', 'Listas compactas', 'Muestra más canciones por pantalla.')}
            </>
          )}
        </section>
      </div>
      <p className="settingsVersion">ALOMS MUSIC · 1.11</p>
    </div>
  )
}
export function LinkImport({ initial, submit }) {
  const [value, setValue] = useState(initial || '')
  const [busy, setBusy] = useState(false)
  const urls = detectLinks(value)
  return (
    <>
      <h2>Importar enlaces</h2>
      <p>
        Pega enlaces de canciones, álbumes, playlists o vídeos. ALOMS comprueba cuáles puede guardar como
        fichas.
      </p>
      <textarea
        value={value}
        autoFocus
        onChange={(e) => setValue(e.target.value)}
        placeholder="Pega tus enlaces aquí"
        aria-label="Enlaces de música"
      />
      <p>Los enlaces se guardan en la biblioteca con el reproductor disponible para cada servicio.</p>
      <button
        className="primary"
        disabled={!urls.length || busy}
        onClick={async () => {
          setBusy(true)
          try {
            await submit(urls)
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? <LoaderCircle className="spin" /> : <Check />}Importar {urls.length || ''}
      </button>
    </>
  )
}
export function TrackEditor({ track, submit }) {
  const [data, update] = useState(track)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit({
          ...data,
          title: data.title.trim(),
          artist: data.artist.trim(),
          album: data.album.trim() || 'Sin álbum',
          albumArtist: data.albumArtist === track.artist ? data.artist.trim() : data.albumArtist,
        })
      }}
    >
      <h2>Editar información</h2>
      {Object.entries({ title: 'Título', artist: 'Artista', album: 'Álbum', number: 'Número de pista' }).map(
        ([key, label]) => (
          <label key={key}>
            {label}
            <input
              type={key === 'number' ? 'number' : 'text'}
              min="0"
              maxLength="160"
              value={data[key] || ''}
              onChange={(e) =>
                update({ ...data, [key]: key === 'number' ? Number(e.target.value) : e.target.value })
              }
            />
          </label>
        ),
      )}
      <button className="primary" disabled={!data.title.trim() || !data.artist.trim()}>
        Guardar cambios
      </button>
    </form>
  )
}
