export const bands = [60, 150, 400, 1000, 2400, 15000]
export const presets = {
  Plano: [0, 0, 0, 0, 0, 0],
  Graves: [5, 3, 1, 0, -1, -1],
  Voz: [-3, -1, 2, 4, 3, 0],
  Brillo: [-2, -1, 0, 1, 3, 4],
  Suave: [2, 1, 0, 0, -2, -3],
}
export function normalizeBands(gains) {
  return bands.map((_, i) => Math.max(-8, Math.min(8, Number(gains?.[i]) || 0)))
}
export function bandLabel(hz) {
  return hz < 1000 ? hz + ' Hz' : (hz / 1000).toLocaleString('es-ES') + ' kHz'
}

let graph
export function updateDesktopEQ(audio, enabled, gains) {
  if (!graph) {
    if (!enabled) return
    const context = new AudioContext()
    const source = context.createMediaElementSource(audio)
    const headroom = context.createGain()
    const filters = bands.map(
      (hz) => new BiquadFilterNode(context, { type: 'peaking', frequency: hz, Q: 0.9, gain: 0 }),
    )
    source.connect(headroom)
    filters.reduce((previous, filter) => previous.connect(filter), headroom).connect(context.destination)
    graph = { context, filters, headroom }
  }
  const values = enabled ? normalizeBands(gains) : presets.Plano
  const headroom = Math.pow(10, -Math.max(0, ...values) / 20)
  graph.headroom.gain.setTargetAtTime(headroom, graph.context.currentTime, 0.025)
  graph.filters.forEach((f, i) => f.gain.setTargetAtTime(values[i], graph.context.currentTime, 0.025))
  return graph.context
}
