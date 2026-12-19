import React, { useEffect, useRef, useState } from 'react'
import { ChevronRight, LoaderCircle, Music2 } from 'lucide-react'
import { clock } from './library'
import { musicAlternatives } from './openMusic'

export function Versions({ track, options, settings, local, select }) {
  const first = useRef(Array.isArray(options))
  const [query, search] = useState([track.artist, track.title].filter(Boolean).join(' '))
  const [songs, setSongs] = useState(options || [])
  const [busy, setBusy] = useState(!options)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const controller = new AbortController()
    setBusy(true)
    const task = setTimeout(async () => {
      const results = query.trim() ? await musicAlternatives(query, settings, local, controller.signal) : []
      if (!controller.signal.aborted) {
        setSongs(results)
        setBusy(false)
      }
    }, 350)
    return () => {
      clearTimeout(task)
      controller.abort()
    }
  }, [query])
  return (
    <>
      <h2>Buscar audio</h2>
      <p>Elige una grabación disponible en ALOMS.</p>
      <input
        aria-label="Buscar otra versión"
        placeholder="Canción y artista"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {busy ? (
        <div className="load">
          <LoaderCircle className="spin" />
          Buscando…
        </div>
      ) : !songs.length ? (
        <p>Prueba solo con el título o importa tu archivo de audio.</p>
      ) : (
        <div className="alternatives">
          {songs.map((t) => (
            <button key={t.id} onClick={() => select(t)}>
              {t.art ? <img src={t.art} alt="" loading="lazy" /> : <Music2 />}
              <div className="info">
                <b>{t.title}</b>
                <small>
                  {t.artist} ·{' '}
                  {t.source === 'openverse'
                    ? 'Catálogo abierto'
                    : t.source === 'audius'
                      ? 'Música independiente'
                      : 'Tu música'}
                </small>
              </div>
              <span>{clock(t.seconds)}</span>
              <ChevronRight />
            </button>
          ))}
        </div>
      )}
    </>
  )
}
