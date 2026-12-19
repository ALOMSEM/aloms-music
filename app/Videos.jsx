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
import { videoWebTarget } from './videoWeb.mjs'
import { searchVideos, videoWords } from './videoSearch'
import { readVideo, removeVideo, videoAccept } from './videoLibrary'
import './videos19.css'

const emptySearch = { items: [], next: null, pending: false, failed: false, limited: false }

function useVideoSearch(query, enabled) {
  const key = enabled ? query.trim() : ''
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
      const result = await searchVideos(key, offset, controller.signal)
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
  onImport,
  onRemove,
  onVideoPlay,
}) {
  const [mode, setMode] = useState('web')
  const [query, setQuery] = useState('')
  const [submitted, setSubmitted] = useState('')
  const [source, setSource] = useState(null)
  const [problem, setProblem] = useState('')
  const [deleting, setDeleting] = useState(false)
  const input = useRef()
  const searchInput = useRef()
  const externalLink = useRef()
  const player = useRef()
  const currentMode = offline ? 'local' : mode
  const active = selected?.url && offline ? undefined : selected
  const terms = videoWords(query)
  const remote = useVideoSearch(submitted, currentMode === 'open')
  const webTarget = currentMode === 'web' ? videoWebTarget(query) : null
  const offered =
    currentMode === 'local'
      ? locals.filter((item) => terms.split(' ').every((term) => videoWords(item.title).includes(term)))
      : currentMode === 'open'
        ? remote.items
        : []

  useEffect(() => {
    setProblem('')
    setDeleting(false)
    setSource(null)
    if (!active || active.url) return
    let cancelled = false
    let url
    readVideo(active.id)
      .then((file) => {
        if (cancelled) return
        if (!file) throw new Error()
        url = URL.createObjectURL(file)
        setSource({ id: active.id, url })
      })
      .catch(() => {
        if (!cancelled) setProblem('No se pudo abrir la copia guardada de este vídeo.')
      })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [active?.id])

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
    if (currentMode === 'web') externalLink.current?.click()
    if (currentMode === 'open' && terms.length > 1) {
      if (submitted === query.trim() && remote.failed) remote.more?.()
      else setSubmitted(query.trim())
    }
    searchInput.current?.blur()
  }
  function clearSearch() {
    setQuery('')
    setSubmitted('')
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
                ['web', 'En la web'],
                ['open', 'En abierto'],
                ['local', 'Mis vídeos'],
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
              aria-describedby={currentMode === 'web' ? 'videoSearchHint' : undefined}
              placeholder={
                currentMode === 'web'
                  ? 'Buscar vídeos o pegar un enlace'
                  : currentMode === 'open'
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
          {currentMode === 'web' && webTarget ? (
            <a
              ref={externalLink}
              className="primary videoSubmit"
              href={webTarget.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                player.current?.pause()
                onVideoPlay()
              }}
            >
              {webTarget.direct ? 'Abrir vídeo' : 'Buscar en la web'} <ArrowUpRight aria-hidden="true" />
            </a>
          ) : (
            currentMode !== 'local' && (
              <button
                className="primary videoSubmit"
                type="submit"
                disabled={currentMode === 'web' || terms.length < 2}
              >
                {currentMode === 'web' ? 'Buscar en la web' : 'Buscar'} <Search aria-hidden="true" />
              </button>
            )
          )}
        </form>
        {currentMode === 'web' && (
          <p className="videoSearchHint" id="videoSearchHint">
            {query.trim() && !webTarget
              ? 'Pega un enlace de vídeo compatible o busca por texto.'
              : 'La búsqueda y los enlaces se abren fuera de ALOMS.'}
          </p>
        )}
      </div>
      {active && (
        <div className="videoNow">
          {src ? (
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
          ) : (
            <div className="videoBackdrop">
              <Film />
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
              {!active.url && (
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
      {currentMode !== 'web' && (
        <div className="videoResults" aria-busy={remote.pending}>
          {currentMode === 'open' && submitted && (
            <h2 className="videoResultTitle">Resultados de «{submitted}»</h2>
          )}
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
                  : submitted
                    ? 'No hay vídeos compatibles para esta búsqueda.'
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
              Mostrando resultados del catálogo alternativo.
            </p>
          )}
          {remote.failed && (
            <div className="videoMessage" role="status">
              El catálogo de vídeos no respondió.{' '}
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
