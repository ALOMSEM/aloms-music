import { publicUrl } from './commonsMedia'

const hosts = [
  'video.blender.org',
  'tilvids.com',
  'framatube.org',
  'video.hardlimit.com',
  'tube-sciences-technologies.apps.education.fr',
]
const index = 'sepiasearch.org'
const searchHosts = [index, ...hosts.filter((host) => host !== 'framatube.org')]
const licenses = new Map([
  [1, 'CC BY'],
  [2, 'CC BY-SA'],
  [7, 'Cesión al dominio público'],
])
const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const embedPattern =
  /^\/videos\/embed\/(?:[A-Za-z0-9]{12,24}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})\/?$/i
const sensitive = /\b(porn\w*|erotic\w*|nsfw|gore|graphic violence|adult (?:film|video)|suicide)\b/i

function isAllowed(record) {
  return (
    record?.privacy?.id === 1 &&
    record.nsfw === false &&
    !record.nsfwFlags &&
    record.isLive !== true &&
    licenses.has(record.licence?.id) &&
    Number.isFinite(record.duration) &&
    record.duration > 0 &&
    typeof record.name === 'string' &&
    !sensitive.test(record.name)
  )
}

function searchItem(record) {
  if (!isAllowed(record) || !uuidPattern.test(record.uuid || '')) return null
  const source = publicUrl(record.url, hosts, '/videos/watch/') || publicUrl(record.url, hosts, '/w/')
  if (!source) return null
  const host = new URL(source).hostname
  if (record.account?.host !== host) return null
  const path = record.thumbnailPath
  const poster =
    typeof path === 'string' &&
    /^\/(?:lazy-static|static)\/thumbnails\/[\w.-]+\.(?:jpg|jpeg|png|webp)$/i.test(path)
      ? 'https://' + host + path
      : ''
  return {
    id: 'peer:' + record.uuid,
    title: record.name.trim().slice(0, 180),
    author: String(record.channel?.displayName || record.account?.displayName || host)
      .trim()
      .slice(0, 120),
    seconds: record.duration,
    poster,
    source,
    license: licenses.get(record.licence.id),
    peer: { host, uuid: record.uuid },
  }
}

async function request(host, path, signal) {
  const controller = new AbortController()
  const cancel = () => controller.abort()
  if (signal?.aborted) throw signal.reason
  signal?.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(cancel, 6500)
  try {
    const response = await fetch('https://' + host + path, {
      credentials: 'omit',
      redirect: 'error',
      signal: controller.signal,
    })
    if (!response.ok) throw new Error('Servidor de PeerTube no disponible')
    return await response.json()
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}

export async function searchPeerTube(query, cursor, signal, spanish = false) {
  const q = query.trim().slice(0, 140)
  if (q.length < 2) return { items: [], next: null }
  const sources = searchHosts.filter((host) => !cursor || Number.isInteger(cursor[host]))
  const pages = await Promise.allSettled(
    sources.map(async (host) => {
      const start = cursor?.[host] || 0
      const params = new URLSearchParams({ search: q, start, count: 18, nsfw: 'false', sort: '-match' })
      for (const id of licenses.keys()) params.append('licenceOneOf', String(id))
      if (spanish) params.append('languageOneOf', 'es')
      if (host !== index) params.set('searchTarget', 'local')
      const result = await request(host, '/api/v1/search/videos?' + params, signal)
      if (!Array.isArray(result.data)) throw new Error('Respuesta de PeerTube no válida')
      const items = result.data
        .filter((entry) => !spanish || /^es(?:-|$)/.test(entry.language?.id || ''))
        .map(searchItem)
        .filter(Boolean)
      const offset = start + result.data.length
      return { host, items, next: result.data.length > 0 && offset < result.total ? offset : null }
    }),
  )
  if (signal?.aborted) throw signal.reason
  const available = pages.filter((page) => page.status === 'fulfilled').map((page) => page.value)
  if (!available.length) throw new Error('No se pudo consultar PeerTube')
  const next = Object.fromEntries(
    available.filter((page) => page.next !== null).map((page) => [page.host, page.next]),
  )
  return {
    items: [...new Map(available.flatMap((page) => page.items).map((item) => [item.id, item])).values()],
    next: Object.keys(next).length ? next : null,
    limited: available.length !== pages.length,
  }
}

export async function loadPeerTubePlayer(item, signal) {
  const { host, uuid } = item.peer
  if (!hosts.includes(host) || !uuidPattern.test(uuid)) throw new Error('Origen de vídeo no compatible')
  const detail = await request(host, '/api/v1/videos/' + uuid, signal)
  if (
    !isAllowed(detail) ||
    detail.uuid !== uuid ||
    detail.state?.id !== 1 ||
    detail.account?.host !== host ||
    typeof detail.embedPath !== 'string' ||
    !embedPattern.test(detail.embedPath)
  )
    throw new Error('Este vídeo ya no está disponible para reproducir en ALOMS.')
  return 'https://' + host + detail.embedPath + '?p2p=0'
}
