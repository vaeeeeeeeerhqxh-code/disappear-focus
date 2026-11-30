type Voice = { stop: () => void }

// Synthesised in the browser so the site ships no audio files. Nothing plays until enable() runs from a user gesture.
export class WorkshopSound {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private drone: Voice | null = null
  private sweep: Voice | null = null
  private on = false

  get enabled() {
    return this.on
  }

  enable() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return false
      this.ctx = new AC()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0.8
      this.master.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    this.on = true
    return true
  }

  disable() {
    this.on = false
    this.setDrone(false)
    this.setSweep(false)
  }

  dispose() {
    this.disable()
    void this.ctx?.close()
    this.ctx = null
  }

  setDrone(active: boolean) {
    const ctx = this.ctx
    if (!active || !this.on || !ctx || !this.master) {
      this.drone?.stop()
      this.drone = null
      return
    }
    if (this.drone) return
    const out = ctx.createGain()
    out.gain.setValueAtTime(0, ctx.currentTime)
    out.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 2.5)
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 420
    filter.connect(out)
    out.connect(this.master)
    const oscs = [55, 82.4, 110.3].map((f, i) => {
      const o = ctx.createOscillator()
      o.type = i === 2 ? 'triangle' : 'sine'
      o.frequency.value = f
      const g = ctx.createGain()
      g.gain.value = i === 2 ? 0.25 : 0.6
      o.connect(g).connect(filter)
      o.start()
      return o
    })
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.07
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 160
    lfo.connect(lfoGain).connect(filter.frequency)
    lfo.start()
    this.drone = {
      stop: () => {
        const now = ctx.currentTime
        out.gain.cancelScheduledValues(now)
        out.gain.setValueAtTime(out.gain.value, now)
        out.gain.linearRampToValueAtTime(0, now + 0.8)
        ;[...oscs, lfo].forEach((o) => o.stop(now + 0.9))
      },
    }
  }

  setSweep(active: boolean) {
    const ctx = this.ctx
    if (!active || !this.on || !ctx || !this.master) {
      this.sweep?.stop()
      this.sweep = null
      return
    }
    if (this.sweep) return
    const noise = ctx.createBufferSource()
    noise.buffer = this.noiseBuffer(ctx)
    noise.loop = true
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = 6
    band.frequency.setValueAtTime(1800, ctx.currentTime)
    band.frequency.exponentialRampToValueAtTime(280, ctx.currentTime + 5)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, ctx.currentTime)
    g.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 0.4)
    noise.connect(band).connect(g).connect(this.master)
    noise.start()
    this.sweep = {
      stop: () => {
        const now = ctx.currentTime
        g.gain.cancelScheduledValues(now)
        g.gain.setValueAtTime(g.gain.value, now)
        g.gain.linearRampToValueAtTime(0, now + 0.35)
        noise.stop(now + 0.4)
      },
    }
  }

  pulse(strength = 1) {
    const ctx = this.ctx
    if (!this.on || !ctx || !this.master) return
    const now = ctx.currentTime
    const thump = ctx.createOscillator()
    thump.type = 'sine'
    thump.frequency.setValueAtTime(150, now)
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.7)
    const tg = ctx.createGain()
    tg.gain.setValueAtTime(0, now)
    tg.gain.linearRampToValueAtTime(0.32 * strength, now + 0.02)
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 1.3)
    thump.connect(tg).connect(this.master)
    thump.start(now)
    thump.stop(now + 1.4)
    this.bell(660, now + 0.02, 0.05 * strength, 2.4)
    this.bell(660 * 2.76, now + 0.02, 0.012 * strength, 1.4)
  }

  chime() {
    const ctx = this.ctx
    if (!this.on || !ctx) return
    const now = ctx.currentTime
    ;[523.25, 659.25, 783.99].forEach((f, i) => {
      this.bell(f, now + i * 0.22, 0.07, 3)
      this.bell(f * 2.76, now + i * 0.22, 0.012, 1.5)
    })
  }

  private bell(freq: number, at: number, gain: number, decay: number) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const o = ctx.createOscillator()
    o.type = 'triangle'
    o.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(gain, at + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay)
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 3200
    o.connect(lp).connect(g).connect(this.master)
    o.start(at)
    o.stop(at + decay + 0.1)
  }

  private noiseBuffer(ctx: AudioContext) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    return buffer
  }
}
