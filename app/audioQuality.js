export const downloadOptions = {
  original: 'Archivo original',
  96: 'MP3 · 96 kb/s',
  160: 'MP3 · 160 kb/s',
  320: 'MP3 · 320 kb/s',
}
export const sampleRates = [32000, 44100, 48000]
export const displayRate = (hz) => (hz / 1000).toLocaleString('es-ES') + ' kHz'

export function basicAudioFormat(format) {
  const codec = String(format.codec || format.container || '')
  const hz = Number(format.sampleRate) || 0
  const bits = Number(format.bitsPerSample) || 0
  const kbps = Math.round((Number(format.bitrate) || 0) / 1000)
  const channels = Number(format.numberOfChannels) || 0
  return { codec, hz, bits, kbps, channels, lossless: format.lossless === true }
}

export async function makeMp3(blob, kbps, rate, signal) {
  // Large sources stay as original copies to avoid overloading the device during decoding.
  if (blob.size > 64 * 1024 * 1024) throw Error('Se guardará el original de este archivo grande.')
  if (signal?.aborted) throw signal.reason
  const context = new OfflineAudioContext(1, 1, rate)
  const decoded = await context.decodeAudioData(await blob.arrayBuffer())
  if (decoded.duration > 1200 || decoded.numberOfChannels > 2) throw Error('Se guardará el archivo original.')
  if (signal?.aborted) throw signal.reason
  const left = decoded.getChannelData(0).slice()
  const right = decoded.numberOfChannels === 2 ? decoded.getChannelData(1).slice() : null
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./encode-worker.js', location.href), { type: 'module' })
    let timer
    function finish(error, result) {
      clearTimeout(timer)
      worker.terminate()
      signal?.removeEventListener('abort', cancel)
      if (error) reject(error)
      else resolve(result)
    }
    function cancel() {
      finish(signal.reason || Error('Descarga cancelada'))
    }
    signal?.addEventListener('abort', cancel, { once: true })
    if (signal?.aborted) {
      cancel()
      return
    }
    timer = setTimeout(() => finish(Error('La conversión agotó su tiempo de espera.')), 85000)
    worker.onmessage = ({ data }) => finish(data.error ? Error(data.error) : null, data.blob)
    worker.onerror = () => finish(Error('El codificador MP3 no pudo ejecutarse.'))
    worker.postMessage({ left, right, rate, kbps }, right ? [left.buffer, right.buffer] : [left.buffer])
  })
}
