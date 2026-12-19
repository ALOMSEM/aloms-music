const formats = new Map([
  ['mp4', 'video/mp4'],
  ['m4v', 'video/mp4'],
  ['webm', 'video/webm'],
  ['mov', 'video/quicktime'],
  ['mkv', 'video/x-matroska'],
])
export const videoAccept =
  'video/mp4,video/webm,video/quicktime,video/x-matroska,.mp4,.m4v,.webm,.mov,.mkv'

export function videoType(name = '', type = '') {
  if (type?.startsWith('audio/')) return ''
  return (
    formats.get(name?.split('.').pop()?.toLowerCase()) ||
    ([...formats.values()].includes(type) ? type : '')
  )
}

let connection
function database() {
  if (!connection) {
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open('aloms-videos', 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('records', { keyPath: 'id' })
        request.result.createObjectStore('media')
      }
      request.onsuccess = () => {
        request.result.onversionchange = () => {
          request.result.close()
          connection = null
        }
        resolve(request.result)
      }
      request.onerror = () => {
        connection = null
        reject(request.error)
      }
    })
  }
  return connection
}

async function transaction(stores, mode, action) {
  const db = await database()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode)
    const request = action(tx)
    tx.oncomplete = () => resolve(request?.result)
    tx.onabort = () => reject(tx.error)
    tx.onerror = () => reject(tx.error)
  })
}

export const listVideos = () =>
  transaction('records', 'readonly', (tx) => tx.objectStore('records').getAll())
export const readVideo = (id) =>
  transaction('media', 'readonly', (tx) => tx.objectStore('media').get(id))

export async function writeVideo(file, clip) {
  const type = videoType(file.name, file.type)
  if (!type || !file.size) throw new Error('Archivo de vídeo incompatible')
  const record = {
    id: 'local:' + (clip?.id || crypto.randomUUID()),
    title: clip?.title || file.name.replace(/\.[^.]+$/, '') || file.name,
    fileName: file.name,
    size: file.size,
    date: Date.now(),
  }
  if (clip) {
    record.seconds = clip.seconds
    record.author = clip.author
    record.source = clip.source
    record.license = clip.license
    record.licenseUrl = clip.licenseUrl
  }
  await transaction(['records', 'media'], 'readwrite', (tx) => {
    tx.objectStore('records').put(record)
    tx.objectStore('media').put(file.slice(0, file.size, type), record.id)
  })
  return record
}

export const removeVideo = (id) =>
  transaction(['records', 'media'], 'readwrite', (tx) => {
    tx.objectStore('records').delete(id)
    tx.objectStore('media').delete(id)
  })
