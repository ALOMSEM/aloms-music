import React, { useEffect, useMemo, useRef, useState } from 'react'
import { FileText, LoaderCircle } from 'lucide-react'
import { clock } from './library'
import { lookupLyrics } from './lyricLookup'
export const maxLyrics = 12000
export function parseLyrics(raw) {
  const offset = Number(raw.match(/^\[offset:([+-]?\d+)\]/im)?.[1] || 0) / 1000
  const lines = raw.split(/\r?\n/).flatMap((line) => {
    const tokens = [...line.matchAll(/\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g)]
    if (!tokens.length) return /^\[\w+:/i.test(line) || !line.trim() ? [] : [{ text: line.trim() }]
    const text = line.slice(tokens.at(-1).index + tokens.at(-1)[0].length).trim()
    return tokens.map(([, mins, secs, frac]) => ({
      text,
      at: Math.max(0, Number(mins) * 60 + Number(secs) + Number('0.' + (frac || '0')) + offset),
    }))
  })
  const synced = lines.filter((line) => Number.isFinite(line.at)).sort((a, b) => a.at - b.at)
  return synced.length ? synced : lines
}
export function Lyrics({ track, raw, allowLookup, onFile, readTime, onSeek }) {
  const [remote, setRemote] = useState('')
  const [state, setState] = useState('')
  const [time, now] = useState(readTime)
  const [follow, setFollow] = useState(true)
  const [error, setError] = useState('')
  const input = useRef()
  const current = useRef()
  const display = raw || (allowLookup ? remote : '')
  const lines = useMemo(() => parseLyrics(display), [display])
  const active = lines.findLastIndex((line) => line.at <= time)
  const synced = lines.some((line) => Number.isFinite(line.at))
  useEffect(() => {
    if (raw || !allowLookup) return
    const controller = new AbortController()
    setState('loading')
    const timeout = setTimeout(() => {
      controller.abort()
      setState('error')
    }, 10000)
    lookupLyrics(track, controller.signal).then((text) => {
      if (controller.signal.aborted) return
      setRemote(text || '')
      setState(text ? '' : 'missing')
    }).catch(() => {
      if (!controller.signal.aborted) setState('error')
    }).finally(() => clearTimeout(timeout))
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [raw, allowLookup, track.id, track.title, track.artist, track.album, track.seconds])
  useEffect(() => {
    if (!synced) return
    const timer = setInterval(() => now(readTime()), 250)
    return () => clearInterval(timer)
  }, [readTime, synced])
  useEffect(() => {
    if (follow) current.current?.scrollIntoView({ block: 'nearest' })
  }, [follow, active])
  async function load(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      if (file.size > 48000 || !/\.(lrc|txt)$/i.test(file.name)) throw new Error()
      const content = (await file.text()).trim()
      if (content.length > maxLyrics || !parseLyrics(content).length) throw new Error()
      onFile(content)
      setError('')
    } catch {
      setError('No se pudo leer el archivo de letras. Usa un archivo LRC o TXT válido.')
    }
  }
  return (
    <section className="lyricsPane">
      <h2>Letra</h2>
      <p>{track.title} · {track.artist}</p>
      {lines.length ? (
        <>
          <div className="lyricTools">
            <small>{synced ? 'Letra sincronizada' : 'Letra completa'}{raw ? ' · Archivo local' : ''}</small>
            {synced && <button className="soft" type="button" aria-pressed={follow} onClick={() => setFollow(!follow)}>
              {follow ? 'Pausar seguimiento' : 'Seguir reproducción'}
            </button>}
          </div>
          <div className="lyricLines" aria-label="Letra de solo lectura">
            {lines.map((line, i) => Number.isFinite(line.at) ? (
              <button key={i} type="button" aria-current={i === active} ref={i === active ? current : null} onClick={() => onSeek(line.at)}>
                <small>{clock(line.at)}</small>
                <span>{line.text || '♪'}</span>
              </button>
            ) : <p key={i}>{line.text}</p>)}
          </div>
        </>
      ) : (
        <>
          <p role="status">
            {allowLookup && state === 'loading' ? <><LoaderCircle className="spin lyricSpinner" /> Buscando letra…</>
              : allowLookup && state === 'error' ? 'El servicio de letras no responde en este momento.'
                : allowLookup ? 'No hay una letra disponible para esta grabación.' : 'Puedes abrir un archivo de letras que tengas guardado.'}
          </p>
          <input ref={input} hidden type="file" accept=".lrc,.txt,text/plain" onChange={load} />
          {error && <p role="status">{error}</p>}
          <button type="button" className="soft" onClick={() => input.current.click()}><FileText /> Abrir archivo de letra</button>
        </>
      )}
    </section>
  )
}
