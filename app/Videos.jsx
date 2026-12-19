import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Film,
  HardDrive,
  Import,
  LoaderCircle,
  Maximize,
  Play,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { clock, size } from './library'
import { searchVideos, videoWords } from './videoSearch'
import { loadPeerTubePlayer, searchPeerTube } from './peerTube'
import { readVideo, removeVideo, videoAccept } from './videoLibrary'
import './videos19.css'

const emptySearch = { items: [], next: null, pending: false, failed: false, limited: false }

function useVideoSearch(query, mode, spanish) {
  const key = query ? JSON.stringify([mode, query, mode === 'peer' && spanish]) : ''
  const [results, setResults] = useState(emptySearch)
  const request = useRef()

  async function load(offset, context) {
    if (!context || context.signal.aborted || context.loading) return
    context.loading = true
    const controller = new AbortController()
    const abort = () => controller.abort()
    context.signal.addEventListener('abort', abort, { once: true })
    const deadline = setTimeout(abort, 10000)
    setResults((previous) => ({
      ...(offset && previous.key === key ? previous : emptySearch),
      key,
      pending: true,
      failed: false,
    }))
    try {
      const result =
        mode === 'peer'
          ? await searchPeerTube(query, offset, controller.signal, spanish)
          : await searchVideos(query, offset, controller.signal)
      if (context.signal.aborted) return
      if (controller.signal.aborted) throw controller.signal.reason
      setResults((previous) => ({
        key,
        items: [
          ...new Map(
            [...(offset ? previous.items : []), ...result.items].map((item) => [item.id, item]),
          ).values(),
        ],
        next: result.next,
        limited: result.limited,
        notice: result.notice,
        pending: false,
        failed: false,
      }))
    } catch {
      if (!context.signal.aborted) setResults((previous) => ({ ...previous, pending: false, failed: true }))
    } finally {
      clearTimeout(deadline)
      context.signal.removeEventListener('abort', abort)
      context.loading = false
    }
  }

  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    const context = { signal: controller.signal, loading: false }
    request.current = context
    load(0, context)
    return () => {
      controller.abort()
      if (request.current === context) request.current = null
    }
  }, [key])

  if (!key) return emptySearch
  const current = results.key === key ? results : { ...emptySearch, pending: true }
  return { ...current, more: () => load(current.next || 0, request.current) }
}

export function Videos({
  offline,
  dataSaver,
  locals,
  selected,
  onSelect,
  onClose,
  onCompanion,
  onImport,
  onRemove,
  onVideoPlay,
}) {
  const [mode, setMode] = useState('peer')
  const [query, setQuery] = useState('')
  const [submitted, setSubmitted] = useState(null)
  const [spanish, setSpanish] = useState(false)
  const [playerAttempt, retryPlayer] = useState(0)
  const [source, setSource] = useState(null)
  const [problem, setProblem] = useState('')
  const [deleting, setDeleting] = useState(false)
  const input = useRef()
  const searchInput = useRef()
  const player = useRef()
  const currentMode = offline ? 'local' : mode
  const active = offline && (selected?.url || selected?.peer) ? undefined : selected
  const searchable = currentMode === 'open' || currentMode === 'peer'
  const submittedQuery = searchable && submitted?.mode === currentMode ? submitted.query : ''
  const terms = videoWords(query)
  const remote = useVideoSearch(submittedQuery, currentMode, spanish)
  const offered =
    currentMode === 'local'
      ? locals.filter((item) => terms.split(' ').every((term) => videoWords(item.title).includes(term)))
      : searchable
        ? remote.items
        : []

  useEffect(() => {
    setProblem('')
    setDeleting(false)
    setSource(null)
    if (!active || active.url) return
    const controller = new AbortController()
    if (active.peer) {
      loadPeerTubePlayer(active, controller.signal)
        .then((url) => {
          if (!controller.signal.aborted) setSource({ id: active.id, url })
        })
        .catch(() => {
          if (!controller.signal.aborted) setProblem('No se pudo abrir este vídeo público en PeerTube.')
        })
      return () => controller.abort()
    }
    let url
    readVideo(active.id)
      .then((file) => {
        if (controller.signal.aborted) return
        if (!file) throw new Error()
        url = URL.createObjectURL(file)
        setSource({ id: active.id, url })
      })
      .catch(() => {
        if (!controller.signal.aborted) setProblem('No se pudo abrir la copia guardada de este vídeo.')
      })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [active?.id, playerAttempt])

  const src = active?.url || (source?.id === active?.id && source?.url) || ''
  const poster = active?.poster && !dataSaver ? active.poster : undefined
  async function fullscreen() {
    try {
      await player.current.requestFullscreen()
    } catch {
      setProblem('La pantalla completa no está disponible en este dispositivo.')
    }
  }
  function submit(e) {
    e.preventDefault()
    if (currentMode === 'companion') {
      player.current?.pause?.()
      if (active?.peer) onClose()
      onCompanion(query.trim())
    }
    if (searchable && terms.length > 1) {
      if (submittedQuery === query.trim() && remote.failed) remote.more?.()
      else setSubmitted({ mode: currentMode, query: query.trim() })
    }
    searchInput.current?.blur()
  }
  function clearSearch() {
    setQuery('')
    setSubmitted(null)
    searchInput.current?.focus()
  }

  return (
    <section className="videoRoom" aria-labelledby="videoTitle">
      <div className="videoHeader">
        <h1 id="videoTitle">Vídeos</h1>
        <input
          ref={input}
          hidden
          type="file"
          accept={videoAccept}
          multiple
          onChange={(e) => {
            onImport(Array.from(e.target.files))
            e.target.value = ''
          }}
        />
        <button className="soft videoImport" type="button" onClick={() => input.current.click()}>
          <Import /> Importar vídeos
        </button>
      </div>
      <div className="videoSearchPanel">
        <div className="filters videoModes" aria-label="Dónde buscar vídeos">
          {(offline
            ? [['local', 'Mis vídeos']]
            : [
                ['peer', 'PeerTube'],
                ['open', 'En abierto'],
                ['local', 'Mis vídeos'],
                ...(onCompanion ? [['companion', 'YTDLnis']] : []),
              ]
          ).map(([id, label]) => (
            <button
              className={'soft ' + (currentMode === id ? 'chosen' : '')}
              type="button"
              key={id}
              aria-pressed={currentMode === id}
              onClick={() => setMode(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <form className="videoSearchBar" onSubmit={submit} role="search" aria-label="Búsqueda de vídeos">
          <div className="videoSearchField">
            <Search aria-hidden="true" />
            <input
              ref={searchInput}
              type="search"
              aria-label="Buscar vídeos"
              enterKeyHint="search"
              autoComplete="off"
              aria-describedby={currentMode === 'companion' ? 'videoSearchHint' : undefined}
              placeholder={
                currentMode === 'companion'
                  ? 'Escribe la consulta para YTDLnis'
                  : currentMode === 'peer'
                    ? 'Buscar o pegar enlace de PeerTube'
                    : searchable
                      ? 'Buscar por título o tema'
                      : 'Buscar en mis vídeos'
              }
              value={query}
              maxLength={500}
              onChange={(e) => {
                setQuery(e.target.value)
                if (!e.target.value.trim()) setSubmitted('')
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && query) {
                  e.preventDefault()
                  e.stopPropagation()
                  clearSearch()
                }
              }}
            />
            {query && (
              <button
                className="videoClear"
                type="button"
                aria-label="Borrar búsqueda de vídeos"
                onClick={clearSearch}
              >
                <X />
              </button>
            )}
          </div>
          {currentMode !== 'local' && (
            <button className="primary videoSubmit" type="submit" disabled={searchable && terms.length < 2}>
              {currentMode === 'companion'
                ? query.trim()
                  ? 'Copiar y abrir YTDLnis'
                  : 'Abrir YTDLnis'
                : 'Buscar'}
              {currentMode === 'companion' ? (
                <ArrowUpRight aria-hidden="true" />
              ) : (
                <Search aria-hidden="true" />
              )}
            </button>
          )}
        </form>
        {currentMode === 'peer' && (
          <label className="videoLanguage">
            Idioma
            <select
              aria-label="Idioma de PeerTube"
              value={spanish ? 'es' : 'all'}
              onChange={(e) => setSpanish(e.target.value === 'es')}
            >
              <option value="all">Todos</option>
              <option value="es">Español</option>
            </select>
          </label>
        )}
        {currentMode === 'companion' && (
          <p className="videoSearchHint" id="videoSearchHint">
            Pega la consulta en el buscador de YTDLnis. Para ver un vídeo guardado en ALOMS, comparte su
            archivo.
          </p>
        )}
      </div>
      {active && (
        <div className="videoNow">
          {src ? (
            active.peer ? (
              <div key={active.id} className="videoPeerSurface" ref={player}>
                <iframe
                  className="videoPeerFrame"
                  src={src}
                  title={'Reproductor de ' + active.title}
                  sandbox="allow-scripts allow-same-origin allow-presentation"
                  allow="fullscreen; picture-in-picture"
                  allowFullScreen
                  referrerPolicy="no-referrer"
                />
                <button
                  type="button"
                  className="soft videoExitFullscreen"
                  aria-label="Salir de pantalla completa"
                  onClick={() => document.exitFullscreen()}
                >
                  <X />
                </button>
              </div>
            ) : (
              <video
                key={active.id}
                ref={player}
                src={src}
                poster={poster}
                controls
                controlsList="nodownload"
                playsInline
                preload={active.url && dataSaver ? 'none' : 'metadata'}
                onPlay={onVideoPlay}
                aria-label={'Reproductor de ' + active.title}
                onError={() =>
                  setProblem(
                    'No se pudo reproducir este archivo. Comprueba la conexión o prueba con MP4 o WebM.',
                  )
                }
              />
            )
          ) : (
            <div className="videoBackdrop">
              {active.peer && !problem ? (
                <span role="status">
                  <LoaderCircle className="spin lyricSpinner" /> Abriendo PeerTube…
                </span>
              ) : (
                <Film />
              )}
            </div>
          )}
          <div className="videoDetails">
            <div>
              <h2>{active.title}</h2>
              <p>{active.author || 'Guardado en este dispositivo'}</p>
              {active.license && (
                <p className="videoCredits">
                  {active.licenseUrl ? (
                    <a href={active.licenseUrl} target="_blank" rel="noreferrer">
                      {active.license}
                    </a>
                  ) : (
                    active.license
                  )}
                  <span> · </span>
                  <a href={active.source} target="_blank" rel="noreferrer">
                    Ficha y créditos <ArrowUpRight />
                  </a>
                </p>
              )}
            </div>
            <div className="actions videoActions">
              {src && (
                <button className="soft" type="button" aria-label="Pantalla completa" onClick={fullscreen}>
                  <Maximize />
                </button>
              )}
              {!active.url && !active.peer && (
                <button
                  className="soft"
                  type="button"
                  aria-label="Quitar vídeo guardado"
                  onClick={() => setDeleting(true)}
                >
                  <Trash2 />
                </button>
              )}
              <button className="soft" type="button" aria-label="Cerrar vídeo" onClick={onClose}>
                <X />
              </button>
            </div>
          </div>
          {problem && (
            <p className="videoMessage" role="status">
              {problem}
              {active.peer && !src && (
                <button className="soft" type="button" onClick={() => retryPlayer((attempt) => attempt + 1)}>
                  Reintentar vídeo
                </button>
              )}
            </p>
          )}
          {deleting && (
            <div className="videoDelete">
              <p>¿Quitar este vídeo de ALOMS?</p>
              <button type="button" className="soft" onClick={() => setDeleting(false)}>
                Cancelar
              </button>
              <button
                type="button"
                className="primary"
                onClick={async () => {
                  try {
                    await removeVideo(active.id)
                    onRemove(active.id)
                  } catch {
                    setProblem('No se pudo quitar el vídeo guardado.')
                    setDeleting(false)
                  }
                }}
              >
                Quitar
              </button>
            </div>
          )}
        </div>
      )}
      {currentMode !== 'companion' && (
        <div className="videoResults" aria-busy={remote.pending}>
          {submittedQuery && <h2 className="videoResultTitle">Resultados de «{submittedQuery}»</h2>}
          {offered.length ? (
            <div className="videoGrid">
              {offered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="videoCard"
                  aria-label={'Abrir vídeo ' + item.title}
                  aria-pressed={item.id === selected?.id}
                  onClick={() => onSelect(item)}
                >
                  <span className="videoThumb">
                    {item.poster && !dataSaver ? (
                      <img loading="lazy" decoding="async" src={item.poster} alt="" />
                    ) : (
                      <Film aria-hidden="true" />
                    )}
                    <span className="videoPlay">
                      <Play aria-hidden="true" />
                    </span>
                    {item.seconds && <span className="videoLength">{clock(item.seconds)}</span>}
                  </span>
                  <span className="videoCardText">
                    <b>{item.title}</b>
                    <small>
                      {item.author || (
                        <>
                          <HardDrive /> En el dispositivo · {size(item.size)}
                        </>
                      )}
                    </small>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            !remote.pending &&
            !remote.failed && (
              <p className="videoMessage" role="status">
                {currentMode === 'local'
                  ? terms
                    ? 'No tienes vídeos guardados con ese nombre.'
                    : 'Todavía no tienes vídeos guardados.'
                  : submittedQuery
                    ? remote.notice || 'No hay vídeos compatibles para esta búsqueda.'
                    : currentMode === 'peer'
                      ? 'Busca vídeos públicos de licencia abierta o pega un enlace de PeerTube.'
                      : 'Busca vídeos de licencia abierta para reproducirlos en ALOMS.'}
              </p>
            )
          )}
          {remote.pending && (
            <p className="videoMessage" role="status">
              <LoaderCircle className="spin lyricSpinner" /> Buscando vídeos en línea…
            </p>
          )}
          {remote.limited && !remote.pending && (
            <p className="referenceHint" role="status">
              {currentMode === 'peer'
                ? 'Algunos servidores de PeerTube están temporalmente indisponibles.'
                : 'Mostrando resultados del catálogo alternativo.'}
            </p>
          )}
          {remote.failed && (
            <div className="videoMessage" role="status">
              {currentMode === 'peer'
                ? 'PeerTube no respondió a esta búsqueda.'
                : 'El catálogo de vídeos no respondió.'}{' '}
              <button className="soft" onClick={remote.more}>
                Reintentar
              </button>
            </div>
          )}
          {!remote.pending && !remote.failed && remote.next !== null && (
            <button className="soft more" onClick={remote.more}>
              Más vídeos
            </button>
          )}
        </div>
      )}
    </section>
  )
}
