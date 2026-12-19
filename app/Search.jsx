import React, { useEffect, useRef, useState } from 'react'
import { LoaderCircle, RefreshCw, Search, Play, ChevronRight, Link2, History, X } from 'lucide-react'
import { canSave, available, playable, spotifyUrl } from './library'
import { openPage, groupOpenTracks } from './openMusic'
import { rank, matches, normalize, detectLinks } from './catalog'

const labels = ['Todo', 'Canciones', 'Artistas', 'Álbumes', 'Playlists', 'Descargables', 'Mi música']
const merge = (items) => Array.from(new Map(items.map((item) => [item.key || item.id, item])).values())
function useCatalog(q, settings, remember, category) {
  const [state, set] = useState({})
  const [retry, again] = useState(0)
  const active = useRef()
  const copiesOnly = category === 'Descargables'
  const enabled = !!q && !settings.offline && settings.openMusic && !['Mi música', 'Playlists'].includes(category)
  const signature = JSON.stringify([q, enabled, retry, copiesOnly])
  const current = state.key === signature ? state : {}
  const run = async (offset, request) => {
    if (!request || request.signal.aborted || request.loading) return
    request.loading = true
    set((prev) => ({ ...prev, key: signature, pending: true, error: false }))
    try {
      const result = await openPage(q, offset, request.signal, copiesOnly)
      if (request.signal.aborted) return
      remember(result.items)
      set((prev) => ({
        key: signature,
        items: merge([...(offset ? prev.items || [] : []), ...result.items]),
        next: result.next,
        partial: result.partial,
        pending: false,
      }))
    } catch {
      if (!request.signal.aborted) set((prev) => ({ ...prev, pending: false, error: true }))
    } finally {
      request.loading = false
    }
  }
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    const request = { signal: controller.signal, loading: false }
    active.current = request
    set({ key: signature })
    const timeout = setTimeout(() => run(0, request), 400)
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [signature])
  return {
    data: current,
    pending: enabled && (current.pending ?? (!current.items && !current.error)),
    failed: !!current.error,
    more: () => run(current.next, active.current),
    retry: () => again((n) => n + 1),
  }
}

export function SearchResults({
  query,
  category,
  change,
  settings,
  remember,
  local,
  albums,
  playlists,
  rows,
  cards,
  links,
  openAlbum,
  toAlbum,
  playSet,
  byId,
  openPlaylist,
  Cover,
  Head,
  openArtist,
  importText,
  linkPreview,
  empty,
  runQuery,
  removeTerm,
  mixes,
  picks,
}) {
  const q = query.trim()
  const link = spotifyUrl(q)
  const isUrl = /^(https?:\/\/|spotify:)/i.test(q)
  const { data, pending, failed, more, retry } = useCatalog(
    isUrl ? '' : q,
    settings,
    remember,
    category,
  )
  const [limit, limitTo] = useState(40)
  useEffect(() => {
    limitTo(40)
  }, [q])
  useEffect(() => {
    limitTo(40)
  }, [category])
  if (!q)
    return (
      <>
        {!!settings.terms.length && (
          <>
            <Head title="Búsquedas recientes" action={() => removeTerm()} text="Borrar todo" />
            <div className="recentQueries">
              {settings.terms.map((term) => (
                <div key={term}>
                  <button onClick={() => runQuery(term)}>
                    <History />
                    {term}
                  </button>
                  <button aria-label={'Quitar ' + term} onClick={() => removeTerm(term)}>
                    <X />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
        {!settings.offline && settings.openMusic ? (
          <>
            <Head title="Explorar" />
            {mixes()}
          </>
        ) : (
          <>
            <Head title="Tu música" />
            {rows(local.filter((t) => !settings.offline || available(t)))}
          </>
        )}
        {!settings.offline && settings.openMusic && (
          <>
            <Head title="Tendencias" />
            {picks()}
          </>
        )}
      </>
    )
  if (isUrl) {
    if (link && detectLinks(q).length === 1)
      return (
        <>
          <Head title="Enlace musical" />
          {links([linkPreview || link])}
          {!!settings.links.length && (
            <>
              <Head title="En tu biblioteca" />
              {links(settings.links)}
            </>
          )}
        </>
      )
    return (
      <>
        <Head title="Importar música" />
        <button className="primary" onClick={() => importText(q)}>
          <Link2 />
          Revisar enlaces
        </button>
        <p className="hint">Los enlaces compatibles se guardan como fichas o se encuentran en el catálogo.</p>
      </>
    )
  }
  const all = category === 'Todo'
  const personal = category === 'Mi música'
  const only = category === 'Descargables'
  const showTracks = all || personal || only || category === 'Canciones'
  const readable = (t) =>
    playable(t) && (!settings.clean || !t.explicit) && (!settings.offline || available(t))
  const test = (x) => matches([x.title, x.artist, x.album].join(' '), q)
  const personalSongs = rank(
    local.filter((t) => test(t) && readable(t)),
    q,
  )
  const localAlbums = albums.filter(test)
  const localLists = playlists.filter(test)
  const localLinks = settings.links.filter(test)
  const pins = settings.pins.filter(test)
  const localArtists = merge(
    local
      .filter((t) => readable(t) && matches(t.artist, q))
      .map((t) => ({
        title: t.artist,
        key: 'local' + normalize(t.artist),
        artist: 'Tu biblioteca',
        art: t.art,
        type: 'Artista',
        source: 'local',
      })),
  )
  const licensed = (data.items || []).map((t) => byId(t.id)).filter(readable)
  const open = groupOpenTracks(licensed)
  const artists = merge([...localArtists, ...open.artists])
  const groups = open.albums
  const found = only ? licensed.filter(canSave) : rank(merge([...personalSongs, ...licensed]), q)
  const seen = new Set()
  const highlights = found.filter((t) => {
    const key = [normalize(t.artist), normalize(t.title)].join('|')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const first = artists[0]
  const best = first && (normalize(first.title) === normalize(q) || !found.length) ? first : found[0]
  const localOnly = personal || settings.offline
  const loading = pending && !localOnly
  function next() {
    if (!data.next || data.error) return null
    return (
      <button
        className="soft more"
        disabled={data.pending}
        onClick={() => {
          limitTo((n) => n + 48)
          more()
        }}
      >
        {data.pending ? <LoaderCircle className="spin" /> : <ChevronRight />}Más resultados
      </button>
    )
  }
  function section(title, tab, items, render) {
    if (!all && category !== tab) return null
    if (!items.length && !data.next) return null
    return (
      <>
        <Head title={title} action={all ? () => change(tab) : null} />
        {render(all ? items.slice(0, 6) : items)}
        {!all && next()}
      </>
    )
  }
  const matchesTab = {
    Artistas: artists.length,
    Álbumes: groups.length + localAlbums.length,
    Playlists: localLists.length,
    Canciones: found.length,
    Descargables: found.length,
    'Mi música':
      personalSongs.length + localAlbums.length + localLinks.length + localLists.length + pins.length,
  }
  const has = all ? found.length || artists.length || groups.length || localAlbums.length || localLists.length : matchesTab[category] > 0
  return (
    <div className="results">
      <div className="split">
        <h2>Resultados</h2>
      </div>
      <div className="filters">
        {labels.map((f) => (
          <button key={f} className={category === f ? 'chosen' : ''} onClick={() => change(f)}>
            {f}
          </button>
        ))}
      </div>
      {all && best && (
        <div className="highlights">
          <section>
            <Head title="Mejor coincidencia" />
            <button
              className={'hit ' + (best.type ? 'artist' : '')}
              onClick={() => (best.type ? openArtist(best) : playSet(highlights))}
            >
              <Cover item={best} />
              <b>{best.title}</b>
              <small>
                {best.type
                  ? 'Artista · ' + best.artist
                  : best.artist +
                    ' · ' +
                    (best.source === 'deezer' || best.source === 'youtube'
                      ? 'Ficha musical'
                      : best.source === 'openverse'
                        ? 'Catálogo abierto'
                        : best.source === 'audius'
                          ? 'Música independiente'
                          : 'Tu biblioteca')}
              </small>
              {!best.type && (
                <span>
                  <Play fill="currentColor" />
                </span>
              )}
            </button>
          </section>
          {!!found.length && (
            <section>
              <Head
                title="Canciones"
                text={'Ver ' + found.length + (data.next ? '+' : '')}
                action={() => change('Canciones')}
              />
              {rows(highlights.slice(0, 5), false, false, highlights)}
            </section>
          )}
        </div>
      )}
      {!all && showTracks && (
        <>
          <Head
            title={only ? 'Canciones descargables' : personal ? 'Tus canciones' : 'Canciones completas'}
          />
          {rows((personal ? personalSongs : found).slice(0, limit))}
          <div className="moreBar">
            {(personal ? personalSongs : found).length > limit ? (
              <button className="soft more" onClick={() => limitTo((n) => n + 40)}>
                Mostrar más canciones
              </button>
            ) : (
              !personal && <>{next()}</>
            )}
          </div>
        </>
      )}
      {section(
        'Artistas',
        'Artistas',
        artists,
        (items) => (
          <div className="artists">{cards(items, openArtist)}</div>
        ),
      )}
      {(all || personal || category === 'Álbumes') && !!localAlbums.length && (
        <>
          <Head title="Tus álbumes" />
          {cards(localAlbums, toAlbum)}
        </>
      )}
      {section('Álbumes', 'Álbumes', groups, (items) => cards(items, openAlbum))}
      {(all || personal || category === 'Playlists') && !!localLists.length && (
        <>
          <Head title="Tus playlists" />
          {cards(localLists, openPlaylist)}
        </>
      )}
      {(personal || all) && !!localLinks.length && (
        <>
          <Head title="Enlaces externos" />
          {links(localLinks)}
        </>
      )}
      {personal && !!pins.length && (
        <>
          <Head title="Guardados" />
          {cards(pins, (a) => (a.type === 'Artista' ? openArtist(a) : openAlbum(a)))}
        </>
      )}
      {loading && (
        <div className="load">
          <LoaderCircle className="spin" />
          Buscando música…
        </div>
      )}
      {!loading &&
        !has &&
        empty(
          only ? 'Sin descargas en esta página' : 'Sin coincidencias',
          settings.offline
            ? 'El modo sin conexión limita la búsqueda a tu música.'
            : only
              ? 'Prueba una búsqueda con otro término.'
              : category === 'Canciones'
                  ? 'No encontramos una grabación completa con ese título en el catálogo.'
                  : 'Prueba con otro nombre, busca solo el título o cambia el filtro.',
          null,
          null,
          Search,
        )}
      {!localOnly && data.partial && (
        <div className="referenceHint" role="status">
          Parte del catálogo abierto está temporalmente indisponible.{' '}
          <button className="soft" onClick={retry}>Reintentar catálogo abierto</button>
        </div>
      )}
      {!localOnly && failed && (
        <button className="soft more" onClick={retry}>
          <RefreshCw />
          Reintentar búsqueda
        </button>
      )}
    </div>
  )
}
