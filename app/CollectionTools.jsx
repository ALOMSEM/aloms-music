import React from 'react'
import { Search, X, ArrowUpWideNarrow } from 'lucide-react'
import { matches } from './catalog'
import { available } from './library'

const compare = (a, b) =>
  String(a || '').localeCompare(String(b || ''), 'es', { sensitivity: 'base', numeric: true })
export function filterMusic(items, query, order, onlyOffline = false) {
  const view = items.filter(
    (t) =>
      (!onlyOffline || available(t)) && (!query || matches([t.title, t.artist, t.album].join(' '), query)),
  )
  if (order === 'title') view.sort((a, b) => compare(a.title, b.title) || compare(a.artist, b.artist))
  if (order === 'artist') view.sort((a, b) => compare(a.artist, b.artist) || compare(a.title, b.title))
  if (order === 'duration') view.sort((a, b) => (a.seconds || 0) - (b.seconds || 0))
  if (order === 'recent') view.sort((a, b) => (b.added || 0) - (a.added || 0))
  return view
}

export function CollectionTools({ query, onQuery, order, onOrder, onlyOffline, onOffline, group = false }) {
  return (
    <div className="collectionTools">
      <label className="collectionSearch">
        <Search aria-hidden="true" />
        <input
          placeholder={group ? 'Buscar en esta lista' : 'Buscar en tu biblioteca'}
          aria-label={group ? 'Buscar en esta lista' : 'Buscar en tu biblioteca'}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
        />
        {query && (
          <button type="button" aria-label="Borrar filtro local" onClick={() => onQuery('')}>
            <X />
          </button>
        )}
      </label>
      <label className="collectionOrder" title="Ordenar">
        <ArrowUpWideNarrow aria-hidden="true" />
        <select
          aria-label={group ? 'Orden de la lista' : 'Orden de tu música'}
          value={order}
          onChange={(e) => onOrder(e.target.value)}
        >
          <option value="original">Orden original</option>
          <option value="title">Título</option>
          <option value="artist">Artista</option>
          <option value="duration">Duración</option>
          <option value="recent">Fecha de importación</option>
        </select>
      </label>
      <button
        className={'soft ' + (onlyOffline ? 'filterOn' : '')}
        onClick={() => onOffline(!onlyOffline)}
        aria-pressed={onlyOffline}
      >
        Sin conexión
      </button>
    </div>
  )
}
