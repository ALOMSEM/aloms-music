import { Mp3Encoder } from './lamejs.js'

self.onmessage = ({ data }) => {
  try {
    const { left, right, rate, kbps } = data
    const encoder = new Mp3Encoder(right ? 2 : 1, rate, kbps)
    const chunks = []
    const l = new Int16Array(1152),
      r = new Int16Array(1152)
    const pcm = (x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767)
    for (let at = 0; at < left.length; at += l.length) {
      const length = Math.min(l.length, left.length - at)
      for (let i = 0; i < length; i++) {
        l[i] = pcm(left[at + i])
        if (right) r[i] = pcm(right[at + i])
      }
      const bytes = encoder.encodeBuffer(l.subarray(0, length), right ? r.subarray(0, length) : undefined)
      if (bytes.length) chunks.push(bytes)
    }
    const last = encoder.flush()
    if (last.length) chunks.push(last)
    self.postMessage({ blob: new Blob(chunks, { type: 'audio/mpeg' }) })
  } catch {
    self.postMessage({ error: 'No se pudo crear la copia MP3.' })
  }
}
