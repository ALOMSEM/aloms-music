import React, { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Film, HardDrive, Import, LoaderCircle, Maximize, Play, Search, Trash2, WifiOff } from 'lucide-react'
import { clock, size } from './library'
import { videoCatalog } from './videoCatalog'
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
      key, pending: true, failed: false,
    }))
    try {
      const result = await searchVideos(key, offset, controller.signal)
      if (context.signal.aborted) return
      if (controller.signal.aborted) throw controller.signal.reason
      setResults((previous) => ({
        key,
        items: [...new Map([...(offset ? previous.items : []), ...result.items].map((item) => [item.id, item])).values()],
        next: result.next,
        limited: result.limited,
        pending: false,
        failed: false,
      }))
    } catch {
      if (!context.signal.aborted)
        setResults((previous) => ({ ...previous, pending: false, failed: true }))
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
    const timer = setTimeout(() => load(0, context), 350)
    return () => {
      clearTimeout(timer)
      controller.abort()
      if (request.current === context) request.current = null
    }
  }, [key])

  if (!key) return emptySearch
  const current = results.key === key ? results : { ...emptySearch, pending: true }
  return { ...current, more: () => load(current.next || 0, request.current) }
}

export function Videos({ offline, dataSaver, locals, selected, onSelect, onImport, onRemove, onVideoPlay }) {
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [source, setSource] = useState(null)
  const [problem, setProblem] = useState('')
  const [deleting, setDeleting] = useState(false)
  const input = useRef()
  const player = useRef()
  const active = selected?.url && offline ? undefined : selected
  const online = !offline && filter !== 'local'
  const terms = videoWords(query)
  const remote = useVideoSearch(query, online && terms.length > 1)
  const listed = (online ? [...(filter === 'open' ? [] : locals), ...videoCatalog] : locals).filter((item) => {
    const label = videoWords([item.title, item.author, item.tag, item.keywords].filter(Boolean).join(' '))
    return terms.split(' ').every((term) => label.includes(term))
  })
  const offered = [...new Map([...listed, ...remote.items].map((item) => [item.source || item.id, item])).values()]

  useEffect(() => {
    setProblem('')
    setDeleting(false)
    setSource(null)
    if (!active || active.url) return
    let cancelled = false
    let url
    readVideo(active.id).then((file) => {
      if (cancelled) return
      if (!file) throw new Error()
      url = URL.createObjectURL(file)
      setSource({ id: active.id, url })
    }).catch(() => {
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

  return (
    <section className="videoRoom" aria-labelledby="videoTitle">
      <div className="videoHeader">
        <h1 id="videoTitle">Vídeos</h1>
        <input ref={input} hidden type="file" accept={videoAccept} multiple onChange={(e) => {
          onImport(Array.from(e.target.files))
          e.target.value = ''
        }} />
        <button className="soft" type="button" onClick={() => input.current.click()}><Import /> Importar vídeos</button>
      </div>
      {active ? (
        <div className="videoNow">
          {src ? <video key={active.id} ref={player} src={src} poster={poster} controls controlsList="nodownload" playsInline
            preload={active.url && dataSaver ? 'none' : 'metadata'} onPlay={onVideoPlay}
            aria-label={'Reproductor de ' + active.title}
            onError={() => setProblem('No se pudo reproducir este archivo. Comprueba la conexión o prueba con MP4 o WebM.')} />
            : <div className="videoBackdrop"><Film /></div>}
          <div className="videoDetails">
            <div>
              <h2>{active.title}</h2>
              <p>{active.author || 'Guardado en este dispositivo'}</p>
              {active.license && <p className="videoCredits">
                {active.licenseUrl ? <a href={active.licenseUrl} target="_blank" rel="noreferrer">{active.license}</a> : active.license}
                <span> · </span>
                <a href={active.source} target="_blank" rel="noreferrer">Ficha y créditos <ArrowUpRight /></a>
              </p>}
            </div>
            <div className="actions videoActions">
              {src && <button className="soft" type="button" aria-label="Pantalla completa" onClick={fullscreen}><Maximize /></button>}
              {!active.url && <button className="soft" type="button" aria-label="Quitar vídeo guardado" onClick={() => setDeleting(true)}><Trash2 /></button>}
            </div>
          </div>
          {problem && <p className="videoMessage" role="status">{problem}</p>}
          {deleting && <div className="videoDelete">
            <p>¿Quitar este vídeo de ALOMS?</p>
            <button type="button" className="soft" onClick={() => setDeleting(false)}>Cancelar</button>
            <button type="button" className="primary" onClick={async () => {
              try {
                await removeVideo(active.id)
                onRemove(active.id)
              } catch {
                setProblem('No se pudo quitar el vídeo guardado.')
                setDeleting(false)
              }
            }}>Quitar</button>
          </div>}
        </div>
      ) : (
        <div className="videoHero">
          <div><h2>{offline ? 'Tus vídeos, sin conexión' : 'Para ver en ALOMS'}</h2>
            <p>{offline ? 'Abre un vídeo guardado o importa uno de tu dispositivo.' : 'Explora vídeos con licencia abierta o añade tus propios archivos.'}</p>
          </div>
          {offline ? <WifiOff aria-hidden="true" /> : <Film aria-hidden="true" />}
        </div>
      )}
      <div className="videoFilters">
        <div className="filters" aria-label="Colección de vídeos">
          {(offline ? [['local', 'Mis vídeos']] : [['all', 'Todos'], ['local', 'Mis vídeos'], ['open', 'En abierto']]).map(([id, label]) => (
            <button className={'soft ' + ((offline || filter === id) ? 'chosen' : '')} type="button" key={id}
              aria-pressed={offline || filter === id} onClick={() => setFilter(id)}>{label}</button>
          ))}
        </div>
        <label className="videoSearch"><Search aria-hidden="true" />
          <input type="search" aria-label="Buscar vídeos" placeholder={online ? 'Buscar vídeos en línea' : 'Buscar en mis vídeos'} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      {offered.length ? (
        <div className="videoGrid">
          {offered.map((item) => <button key={item.id} type="button" className="videoCard"
            aria-label={'Abrir vídeo ' + item.title} aria-pressed={item.id === selected?.id} onClick={() => onSelect(item)}>
            <span className="videoThumb">
              {item.poster && !dataSaver ? <img loading="lazy" decoding="async" src={item.poster} alt="" /> : <Film aria-hidden="true" />}
              <span className="videoPlay"><Play aria-hidden="true" /></span>
              {item.seconds && <span className="videoLength">{clock(item.seconds)}</span>}
            </span>
            <b>{item.title}</b>
            <small>{item.author || <><HardDrive /> En el dispositivo · {size(item.size)}</>}</small>
          </button>)}
        </div>
      ) : !remote.pending && !remote.failed && <p className="videoMessage" role="status">{query.trim() ? 'No hay vídeos compatibles para esta búsqueda.' : 'Todavía no tienes vídeos guardados.'}</p>}
      {remote.pending && <p className="videoMessage" role="status"><LoaderCircle className="spin lyricSpinner" /> Buscando vídeos en línea…</p>}
      {remote.limited && !remote.pending && <p className="referenceHint" role="status">El buscador general está ocupado. Mostrando resultados del catálogo alternativo.</p>}
      {remote.failed && <div className="videoMessage" role="status">El catálogo de vídeos no respondió. <button className="soft" onClick={remote.more}>Reintentar</button></div>}
      {!remote.pending && !remote.failed && remote.next !== null && <button className="soft more" onClick={remote.more}>Más vídeos</button>}
    </section>
  )
}
