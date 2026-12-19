const analysisCache = new Map()
const inputLimit = 20 * 1024 * 1024

export function gainFor(level, measurement) {
  const target = { quiet: -22, normal: -18, loud: -15 }[level] ?? -18
  if (!measurement || !Number.isFinite(measurement.db) || !(measurement.peak > 0)) return 1
  const adjust = Math.max(-20, Math.min(8, target - measurement.db))
  return Math.min(10 ** (adjust / 20), 0.97 / measurement.peak)
}

function analyzePCM(buffer) {
  let peak = 0,
    energy = 0,
    frames = 0
  const block = Math.round(buffer.sampleRate * 0.25)
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const pcm = buffer.getChannelData(c)
    for (let start = 0; start < pcm.length; start += block) {
      const end = Math.min(start + block, pcm.length)
      let sum = 0,
        count = 0
      for (let i = start; i < end; i += 2) {
        const x = pcm[i]
        peak = Math.max(peak, Math.abs(x), Math.abs(pcm[i + 1] || 0))
        sum += x * x
        count++
      }
      if (sum / count > 0.00001585) {
        energy += sum
        frames += count
      }
    }
  }
  return peak > 0 && frames > 0 ? { db: 10 * Math.log10(energy / frames), peak } : null
}

export function measureAudio(id, getBlob, seconds) {
  if (seconds > 660 || !seconds) return Promise.resolve(null)
  if (analysisCache.has(id)) return analysisCache.get(id)
  const task = (async () => {
    const blob = await getBlob()
    if (!blob || blob.size > inputLimit) return null
    const context = new OfflineAudioContext(1, 1, 24000)
    return analyzePCM(await context.decodeAudioData(await blob.arrayBuffer()))
  })().catch(() => null)
  if (analysisCache.size >= 60) analysisCache.delete(analysisCache.keys().next().value)
  analysisCache.set(id, task)
  return task
}
