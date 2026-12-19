import React, { useEffect, useRef, useState } from 'react'
import { LoaderCircle, RefreshCw, Search, Play, ChevronRight, Link2, History, X } from 'lucide-react'
import { canSave, available, playable, spotifyUrl } from './library'
import { openPage, groupOpenTracks } from './openMusic'
import { dzPage, rank, matches, normalize, detectLinks } from './catalog'
import { References } from './References'

const labels = ['Todo', 'Canciones', 'Fichas', 'Artistas', 'Álbumes', 'Playlists', 'Descargables', 'Mi música']
const sourceNames = { open: 'catálogo abierto', track: 'fichas de canciones', artist: 'fichas de artistas', album: 'fichas de álbumes' }
const referenceKinds = { Todo: 'track', Fichas: 'track', Artistas: 'artist', Álbumes: 'album' }
const merge = (items) => Array.from(new Map(items.map((item) => [item.key || item.id, item])).values())
function useCatalog(q, settings, remember, category) {
  const [state, set] = useState({})
  const [retry, again] = useState(0)
  const requests = useRef(new Set())
  const active = useRef()
  const copiesOnly = category === 'Descargables'
  const providers = []
  if (!settings.offline && !['Mi música', 'Fichas', 'Playlists'].includes(category) && settings.openMusic) providers.push('open')
  if (!settings.offline && settings.catalogReferences && referenceKinds[category]) providers.push(referenceKinds[category])
  const signature = JSON.stringify([q, providers, retry, copiesOnly])
  const current = state.key === signature ? state : {}
  const run = async (type, offset, controller) => {
    if (controller.signal.aborted || requests.current.has(type)) return
    requests.current.add(type)
    set((prev) => ({ ...prev, [type]: { ...prev[type], pending: true, error: false } }))
    const request = new AbortController()
    const abort = () => request.abort()
    controller.signal.addEventListener('abort', abort)
    const delay = setTimeout(abort, 15500)
    try {
      const result = type === 'open'
        ? await openPage(q, offset, request.signal, copiesOnly)
        : await dzPage(q, type, offset, request.signal)
      if (controller.signal.aborted) return
      remember(result.items)
      set((prev) => {
        const old = prev[type]?.items || []
        const items = merge([...old, ...result.items])
        const next = offset && old.length === items.length && result.items.length ? null : result.next
        return { ...prev, [type]: { items, next, partial: result.partial, pending: false } }
      })
    } catch {
      if (!controller.signal.aborted)
        set((prev) => ({ ...prev, [type]: { ...prev[type], pending: false, error: true } }))
    } finally {
      clearTimeout(delay)
      controller.signal.removeEventListener('abort', abort)
      if (!controller.signal.aborted) requests.current.delete(type)
    }
  }
  useEffect(() => {
    const controller = new AbortController()
    active.current = controller
    requests.current.clear()
    set({ key: signature })
    if (!q || !providers.length) return
    const timeout = setTimeout(() => {
      for (const type of providers) run(type, 0, controller)
    }, 400)
    return () => {
      clearTimeout(timeout)
      controller.abort()
    }
  }, [signature])
  return {
    data: current,
    pending: providers.some((p) => !current[p] || current[p].pending),
    failed: [...new Set(providers.filter((p) => current[p]?.error).map((p) => sourceNames[p]))],
    more: (type) => run(type, current[type]?.next || 0, active.current),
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
  openReference,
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
  const licensed = (data.open?.items || []).map((t) => byId(t.id)).filter(readable)
  const open = groupOpenTracks(licensed)
  const artists = merge([...localArtists, ...open.artists])
  const groups = open.albums
  const referenceTracks = (data.track?.items || []).filter((t) => !settings.clean || !t.explicit)
  const referenceArtists = data.artist?.items || []
  const referenceAlbums = data.album?.items || []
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
  function next(key) {
    const section = data[key]
    if (!section?.next || section.error) return null
    return (
      <button
        className="soft more"
        disabled={section.pending}
        onClick={() => {
          limitTo((n) => n + 48)
          more(key)
        }}
      >
        {section.pending ? <LoaderCircle className="spin" /> : <ChevronRight />}Más de {sourceNames[key]}
      </button>
    )
  }
  function section(title, tab, items, render, key) {
    if (!all && category !== tab) return null
    if (!items.length && !data[key]?.next) return null
    return (
      <>
        <Head title={title} action={all ? () => change(tab) : null} />
        {render(all ? items.slice(0, 6) : items)}
        {!all && next(key)}
      </>
    )
  }
  const matchesTab = {
    Artistas: artists.length + referenceArtists.length,
    Álbumes: groups.length + localAlbums.length + referenceAlbums.length,
    Playlists: localLists.length,
    Fichas: referenceTracks.length,
    Canciones: found.length,
    Descargables: found.length,
    'Mi música':
      personalSongs.length + localAlbums.length + localLinks.length + localLists.length + pins.length,
  }
  const has = all ? Object.values(matchesTab).some(Boolean) : matchesTab[category] > 0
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
                text={'Ver ' + found.length + (data.open?.next ? '+' : '')}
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
              !personal && <>{next('open')}</>
            )}
          </div>
        </>
      )}
      {(all || category === 'Fichas') && !!referenceTracks.length && (
        <section>
          <Head title="Fichas de canciones" action={all ? () => change('Fichas') : null} />
          <p className="referenceHint">Abre una ficha para buscar una grabación completa o visitar la fuente.</p>
          <References tracks={all ? referenceTracks.slice(0, 5) : referenceTracks} Cover={Cover} onOpen={openReference} />
        </section>
      )}
      {category === 'Fichas' && next('track')}
      {section(
        'Artistas',
        'Artistas',
        artists,
        (items) => (
          <div className="artists">{cards(items, openArtist)}</div>
        ),
        'open',
      )}
      {(all || personal || category === 'Álbumes') && !!localAlbums.length && (
        <>
          <Head title="Tus álbumes" />
          {cards(localAlbums, toAlbum)}
        </>
      )}
      {section('Álbumes', 'Álbumes', groups, (items) => cards(items, openAlbum), 'open')}
      {(all || personal || category === 'Playlists') && !!localLists.length && (
        <>
          <Head title="Tus playlists" />
          {cards(localLists, openPlaylist)}
        </>
      )}
      {section('Fichas de artistas', 'Artistas', referenceArtists, (items) => cards(items, openArtist), 'artist')}
      {section('Fichas de álbumes', 'Álbumes', referenceAlbums, (items) => cards(items, openAlbum), 'album')}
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
              : category === 'Fichas' && !settings.catalogReferences
                ? 'Puedes activar las fichas de catálogo en Ajustes de búsqueda.'
                : category === 'Canciones'
                  ? 'Consulta Fichas si buscas una canción que aún no tiene grabación completa disponible en ALOMS.'
                  : 'Prueba con otro nombre, busca solo el título o cambia el filtro.',
          category === 'Canciones' && !settings.offline && settings.catalogReferences ? () => change('Fichas') : null,
          category === 'Canciones' ? 'Ver fichas' : null,
          Search,
        )}
      {!localOnly && data.open?.partial && (
        <div className="referenceHint" role="status">
          Parte del catálogo abierto está temporalmente indisponible.{' '}
          <button className="soft" onClick={retry}>Reintentar catálogo abierto</button>
        </div>
      )}
      {!localOnly && !!failed.length && (
        <button className="soft more" onClick={retry}>
          <RefreshCw />
          Reintentar en {failed.join(' y ')}
        </button>
      )}
    </div>
  )
}
