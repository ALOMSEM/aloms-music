// Interprets the public playlist export format used by RiMusic 0.6.76.
function csvRows(text) {
  const delimiter = text.split(/\r?\n/, 1)[0].includes(';') ? ';' : ','
  const rows = []
  let cell = '',
    row = [],
    quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && c === delimiter) {
      row.push(cell.trim())
      cell = ''
    } else if (!quoted && (c === '\n' || c === '\r')) {
      row.push(cell.trim())
      if (row.some(Boolean)) rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (quoted) throw Error('El CSV contiene una fila incompleta.')
  if (cell || row.length) rows.push([...row, cell.trim()])
  return rows
}
export async function riPlaylists(file) {
  if (file.size > 8 * 1024 * 1024) throw Error('El CSV supera los 8 MB. Divídelo en varias listas.')
  const [columns, ...rows] = csvRows((await file.text()).replace(/^\uFEFF/, ''))
  if (!columns?.includes('MediaId') || !columns.includes('Title'))
    throw Error('Selecciona un CSV de playlist con las columnas MediaId y Title.')
  const groups = new Map(),
    songs = new Map()
  let skipped = 0
  for (const row of rows) {
    const get = (key) => row[columns.indexOf(key)] || ''
    const video = get('MediaId')
    if (!/^[A-Za-z0-9_-]{11}$/.test(video) || !get('Title')) {
      skipped++
      continue
    }
    const group = get('PlaylistName') || file.name.replace(/\.csv$/i, '')
    const id = 'yt' + video
    const secs = get('Duration')
      .split(':')
      .reduce((n, x) => n * 60 + Number(x), 0)
    if (!groups.has(group)) groups.set(group, new Set())
    groups.get(group).add(id)
    if (songs.has(id)) continue
    songs.set(id, {
      id,
      video,
      source: 'youtube',
      title: get('Title').slice(0, 320),
      artist: get('Artists').slice(0, 250) || 'Artista desconocido',
      album: get('AlbumTitle').slice(0, 250),
      seconds: Number.isFinite(secs) ? Math.max(0, secs) : 0,
      link: 'https://music.youtube.com/watch?v=' + video,
      art: 'https://i.ytimg.com/vi/' + video + '/mqdefault.jpg',
    })
  }
  if (!songs.size) throw Error('Este CSV no contiene identificadores de vídeo válidos.')
  return { songs: [...songs.values()], skipped, groups }
}
export function audioDetails(format) {
  const fields = [format.codec || format.container]
  if (format.sampleRate) fields.push((format.sampleRate / 1000).toLocaleString('es') + ' kHz')
  if (format.bitsPerSample) fields.push(format.bitsPerSample + ' bits')
  if (format.bitrate) fields.push(Math.round(format.bitrate / 1000) + ' kb/s')
  return fields.filter(Boolean).join(' · ')
}
