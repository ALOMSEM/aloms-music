// The native host responds over a channel scoped to the ALOMS page.
export class NativeAudio extends EventTarget {
  constructor(channel) {
    super()
    this.channel = channel
    this.id = 1
    this.src = ''
    this.paused = true
    this.duration = this.time = 0
    this.gain = this.rate = 1
    this.pitch = true
    this.equalizer = false
    this.eqBands = []
    this.skipSilence = false
    this.silent = false
  }
  send(deck, fields = {}) {
    this.channel()?.postMessage(JSON.stringify({ deck, id: this.id, ...fields }))
  }
  config() {
    return {
      volume: this.silent ? 0 : this.gain,
      rate: this.rate,
      pitch: this.pitch,
      skipSilence: this.skipSilence,
      equalizer: this.equalizer,
      eqBands: this.eqBands,
    }
  }
  get volume() {
    return this.gain
  }
  set volume(v) {
    this.gain = v
    this.send('settings', this.config())
  }
  get muted() {
    return this.silent
  }
  set muted(v) {
    this.silent = v
    this.send('settings', this.config())
  }
  set playbackRate(v) {
    this.rate = v
    this.send('settings', this.config())
  }
  set preservesPitch(v) {
    this.pitch = v
    this.send('settings', this.config())
  }
  set omitSilence(v) {
    this.skipSilence = v
    this.send('settings', this.config())
  }
  setEqualizer(enabled, bands) {
    this.equalizer = enabled
    this.eqBands = bands
    this.send('settings', this.config())
  }
  get currentTime() {
    return this.time
  }
  set currentTime(at) {
    this.time = at
    this.send('seek', { at })
  }
  getAttribute(name) {
    return name === 'src' ? this.src : null
  }
  removeAttribute(name) {
    if (name === 'src') this.src = ''
  }
  fire(name) {
    this.dispatchEvent(new Event(name))
  }
  load(fade = 0) {
    if (fade > 0) this.send('retire', { seconds: fade })
    else this.send('reset')
    this.id++
    this.finish(Error('Reproducción cancelada'))
    this.started = false
    this.paused = true
    this.time = this.duration = 0
    this.blob = this.error = null
    this.format = null
    this.eqActive = false
    this.offset = 0
    this.fire('timeupdate')
  }
  finish(error) {
    clearTimeout(this.timer)
    if (error) this.reject?.(error)
    else this.resolve?.()
    this.reject = this.resolve = this.pending = null
  }
  armTimeout() {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.receive({ id: this.id, event: 'error' }), 25000)
  }
  play() {
    if (this.pending) return this.pending
    if (!this.channel() || !this.src) return Promise.reject(Error('Reproductor pendiente'))
    const resuming = this.started && !this.error
    this.error = null
    this.pending = new Promise((ok, fail) => {
      this.resolve = ok
      this.reject = fail
    })
    this.armTimeout()
    if (resuming) this.send('play')
    else {
      this.id++
      this.started = true
      this.offset = 0
      this.send('begin', { url: this.blob ? 'local' : this.src, extension: this.extension, ...this.config() })
    }
    return this.pending
  }
  pause() {
    this.send('pause')
    this.paused = true
  }
  async receive(packet) {
    if (packet.id !== this.id) return
    const event = packet.event
    if (packet.format || typeof packet.eq === 'boolean') {
      if (packet.format) this.format = packet.format
      if (typeof packet.eq === 'boolean') this.eqActive = packet.eq
      this.fire('audioformat')
    }
    if (event === 'chunk') {
      try {
        this.armTimeout()
        if (this.offset >= this.blob.size) {
          this.send('commit', this.config())
          return
        }
        const piece = this.blob.slice(this.offset, this.offset + 144 * 1024)
        const encoded = await new Promise((ok, fail) => {
          const reader = new FileReader()
          reader.onload = () => ok(reader.result.split(',')[1])
          reader.onerror = () => fail(reader.error)
          reader.readAsDataURL(piece)
        })
        if (packet.id !== this.id) return
        this.offset += piece.size
        this.send('chunk', { data: encoded })
      } catch {
        if (packet.id === this.id) this.receive({ id: this.id, event: 'error' })
      }
      return
    }
    if (Number.isFinite(packet.time)) this.time = packet.time
    if (Number.isFinite(packet.duration)) this.duration = packet.duration
    if (event === 'error') {
      this.error = Error('El motor de audio no pudo iniciar la pista')
      this.paused = true
      this.send('reset')
      this.finish(this.error)
    }
    if (event === 'playing') {
      this.paused = false
      this.finish()
    }
    if (event === 'ended' || event === 'pause') this.paused = true
    this.fire({ time: 'timeupdate', ready: 'canplay' }[event] || event)
  }
}
