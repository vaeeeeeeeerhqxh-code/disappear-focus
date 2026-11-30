import type { FocusMode, FocusStatus } from '@/lib/focus-store'

export type VesselInput = {
  progress: number
  status: FocusStatus
  mode: FocusMode
}

const TEAL: [number, number, number] = [98, 227, 211]
const REST: [number, number, number] = [214, 196, 140]
const BONE = '232,225,204'
const MOTES = 54
const BURST = 70

const hash = (n: number) => {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453
  return v - Math.floor(v)
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

export class VesselEngine {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private w = 0
  private h = 0
  private dpr = 1
  private input: VesselInput = { progress: 0, status: 'idle', mode: 'focus' }
  private motion = true
  private visible = true
  private pageVisible = true
  private raf = 0
  private last = 0
  private sinceDraw = 0

  private flow = 0
  private breath = 0
  private level = 0
  private warm = 0
  private intensity = 0.4
  private discharge = 0
  private burst: { x: number; y: number; vx: number; vy: number; life: number }[] = []

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('2d context unavailable')
    this.ctx = ctx
  }

  resize(w: number, h: number) {
    this.w = Math.max(1, Math.round(w))
    this.h = Math.max(1, Math.round(h))
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.75)
    this.canvas.width = Math.round(this.w * this.dpr)
    this.canvas.height = Math.round(this.h * this.dpr)
    this.canvas.style.width = `${this.w}px`
    this.canvas.style.height = `${this.h}px`
    this.draw()
  }

  set(input: VesselInput, immediate = false) {
    this.input = input
    if (immediate) {
      this.level = this.targetLevel()
      this.warm = input.mode === 'focus' ? 0 : 1
      this.intensity = this.targetIntensity()
    }
    if (!this.motion) {
      this.level = this.targetLevel()
      this.warm = input.mode === 'focus' ? 0 : 1
      this.intensity = this.targetIntensity()
      this.draw()
    }
  }

  fireDischarge() {
    if (!this.motion) return
    this.discharge = 1
    const top = this.geometry()
    this.burst = Array.from({ length: BURST }, (_, i) => {
      const a = (i / BURST) * Math.PI * 2 + Math.random() * 0.2
      const sp = 60 + Math.random() * 220
      return { x: top.cx, y: top.crystalY, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7 - 30, life: 1 }
    })
    this.kick()
  }

  setMotion(on: boolean) {
    this.motion = on
    if (!on) {
      this.discharge = 0
      this.burst = []
      this.set(this.input)
    }
    this.kick()
  }

  setVisible(v: boolean) {
    this.visible = v
    this.kick()
  }

  setPageVisible(v: boolean) {
    this.pageVisible = v
    this.kick()
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  private targetLevel() {
    const p = clamp(this.input.progress, 0, 1)
    return this.input.mode === 'focus' ? p : 1 - p
  }

  private targetIntensity() {
    if (this.input.status === 'running') return 1
    if (this.input.status === 'paused') return 0.72
    return 0.4
  }

  private kick() {
    if (this.raf || !this.motion || !this.visible || !this.pageVisible) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.loop)
  }

  private loop = (now: number) => {
    this.raf = 0
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    const running = this.input.status === 'running'
    const k = 1 - Math.exp(-dt * 2.2)
    this.level += (this.targetLevel() - this.level) * k
    this.warm += ((this.input.mode === 'focus' ? 0 : 1) - this.warm) * (1 - Math.exp(-dt * 1.5))
    this.intensity += (this.targetIntensity() - this.intensity) * (1 - Math.exp(-dt * 1.8))
    this.breath += dt
    if (running) this.flow += dt
    if (this.discharge > 0) this.discharge = Math.max(0, this.discharge - dt / 2)
    for (const b of this.burst) {
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.vx *= 1 - dt * 1.4
      b.vy = b.vy * (1 - dt * 1.4) + 12 * dt
      b.life -= dt / 1.8
    }
    this.burst = this.burst.filter((b) => b.life > 0)

    this.sinceDraw += dt
    const interval = running || this.discharge > 0 ? 1 / 45 : 1 / 30
    if (this.sinceDraw >= interval) {
      this.sinceDraw = 0
      this.draw()
    }
    if (this.motion && this.visible && this.pageVisible) this.raf = requestAnimationFrame(this.loop)
  }

  private geometry() {
    const { w, h } = this
    const S = Math.min(w * 0.9, h * 0.62)
    const vw = S * 0.26
    const vh = Math.min(S * 0.95, h * 0.62)
    const cx = w / 2
    const top = h * 0.5 - vh / 2 + h * 0.04
    const bottom = top + vh
    return { S, vw, vh, cx, top, bottom, crystalY: top - S * 0.16 }
  }

  private color(alpha: number, lift = 0) {
    const c = [0, 1, 2].map((i) => mix(TEAL[i], REST[i], this.warm) + (255 - mix(TEAL[i], REST[i], this.warm)) * lift)
    return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha.toFixed(3)})`
  }

  private capsule(x: number, y: number, w: number, h: number) {
    const ctx = this.ctx
    const r = w / 2
    ctx.beginPath()
    ctx.moveTo(x, y + r)
    ctx.arc(x + r, y + r, r, Math.PI, 0)
    ctx.lineTo(x + w, y + h - r)
    ctx.arc(x + r, y + h - r, r, 0, Math.PI)
    ctx.closePath()
  }

  private draw() {
    if (!this.w) return
    const ctx = this.ctx
    const { w, h } = this
    const g = this.geometry()
    const t = this.flow
    const br = this.breath
    const I = this.intensity
    const D = this.discharge
    const running = this.input.status === 'running'
    const paused = this.input.status === 'paused'
    const draining = this.input.mode !== 'focus'

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    ctx.clearRect(0, 0, w, h)

    // fog and shaft
    ctx.save()
    ctx.translate(w * 0.5 + Math.sin(br * 0.05) * w * 0.05, h * 0.95)
    ctx.scale(1, 0.32)
    const fog = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.7)
    fog.addColorStop(0, 'rgba(78,88,52,0.45)')
    fog.addColorStop(1, 'rgba(78,88,52,0)')
    ctx.fillStyle = fog
    ctx.fillRect(-w, -h * 3, w * 2, h * 6)
    ctx.restore()

    ctx.globalCompositeOperation = 'lighter'
    const sx = w * 0.72 + Math.sin(br * 0.1) * w * 0.02
    const shaft = ctx.createLinearGradient(sx, 0, sx - h * 0.4, h)
    shaft.addColorStop(0, `rgba(${BONE},${0.05 + D * 0.06})`)
    shaft.addColorStop(1, `rgba(${BONE},0)`)
    ctx.fillStyle = shaft
    ctx.beginPath()
    ctx.moveTo(sx - w * 0.03, 0)
    ctx.lineTo(sx + w * 0.05, 0)
    ctx.lineTo(sx - h * 0.4 + w * 0.12, h)
    ctx.lineTo(sx - h * 0.4 - w * 0.1, h)
    ctx.closePath()
    ctx.fill()

    // halo
    const surfaceY = g.bottom - g.vw * 0.15 - (g.vh - g.vw * 0.3) * this.level
    const haloR = g.S * (0.55 + this.level * 0.25 + D * 0.5)
    const halo = ctx.createRadialGradient(g.cx, surfaceY, 0, g.cx, surfaceY, haloR)
    halo.addColorStop(0, this.color(0.1 + I * 0.1 * (0.4 + this.level) + D * 0.3))
    halo.addColorStop(1, this.color(0))
    ctx.fillStyle = halo
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'source-over'

    // floating bronze slats behind
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1
      const off = (0.62 + (i > 1 ? 0.32 : 0)) * g.S * 0.5
      const bob = Math.sin(br * 0.4 + i * 1.7) * g.S * 0.012 * (paused ? 0.3 : 1)
      const x = g.cx + side * off
      const y = g.top + g.vh * (0.2 + (i > 1 ? 0.35 : 0.1)) + bob
      const len = g.vh * (i > 1 ? 0.28 : 0.42)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(side * (0.06 + i * 0.03) + Math.sin(br * 0.2 + i) * 0.015)
      const sw = g.S * (i > 1 ? 0.025 : 0.035)
      const grd = ctx.createLinearGradient(-sw, 0, sw, 0)
      grd.addColorStop(0, 'rgb(46,40,26)')
      grd.addColorStop(0.5, i > 1 ? 'rgb(96,104,82)' : 'rgb(138,110,66)')
      grd.addColorStop(1, 'rgb(38,33,22)')
      ctx.fillStyle = grd
      ctx.beginPath()
      ctx.moveTo(-sw, 0)
      ctx.lineTo(sw, sw * 0.6)
      ctx.lineTo(sw * 0.8, len)
      ctx.lineTo(-sw * 0.9, len - sw * 0.8)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = `rgba(${BONE},0.12)`
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.strokeStyle = 'rgba(20,18,12,0.6)'
      ctx.beginPath()
      for (let k = 1; k < 5; k++) {
        ctx.moveTo(-sw * 0.6, (len * k) / 5)
        ctx.lineTo(sw * 0.6, (len * k) / 5 + sw * 0.2)
      }
      ctx.stroke()
      ctx.restore()
    }

    // gathering motes
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < MOTES; i++) {
      const speed = 0.05 + hash(i * 2.3) * 0.06
      let p = (hash(i * 5.1) + t * speed) % 1
      if (draining) p = 1 - p
      const side = hash(i * 1.7) > 0.5 ? 1 : -1
      const startR = g.S * (0.55 + hash(i * 3.7) * 0.5)
      const startA = (hash(i * 4.4) - 0.5) * 1.6
      const sx0 = g.cx + side * Math.cos(startA) * startR
      const sy0 = g.top + g.vh * 0.5 + Math.sin(startA) * startR * 0.8
      const ex = g.cx + side * g.vw * 0.48
      const ey = clamp(surfaceY + (hash(i * 6.2) - 0.5) * g.vw, g.top + g.vw * 0.4, g.bottom - g.vw * 0.3)
      const e = p * p * (3 - 2 * p)
      const curl = Math.sin(p * Math.PI) * g.S * 0.08 * side
      const jitter = paused ? Math.sin(br * 2 + i) * 1.2 : 0
      const x = mix(sx0, ex, e) + jitter
      const y = mix(sy0, ey, e) - curl + jitter
      const fade = Math.sin(p * Math.PI)
      const a = fade * (0.12 + 0.5 * I) * (this.input.status === 'idle' ? 0.45 : 1)
      const size = 1 + hash(i * 8.8) * 1.6
      ctx.fillStyle = this.color(a, 0.4)
      ctx.fillRect(x - size / 2, y - size / 2, size, size)
      if (running && fade > 0.3) {
        const tx = mix(sx0, ex, Math.max(0, e - 0.04))
        const ty = mix(sy0, ey, Math.max(0, e - 0.04)) - Math.sin(Math.max(0, p - 0.03) * Math.PI) * g.S * 0.08 * side
        ctx.strokeStyle = this.color(a * 0.4)
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(tx, ty)
        ctx.stroke()
      }
    }
    ctx.globalCompositeOperation = 'source-over'

    // vessel glass back
    const vx = g.cx - g.vw / 2
    this.capsule(vx, g.top, g.vw, g.vh)
    const glass = ctx.createLinearGradient(vx, 0, vx + g.vw, 0)
    glass.addColorStop(0, 'rgba(20,26,20,0.75)')
    glass.addColorStop(0.5, 'rgba(14,18,14,0.6)')
    glass.addColorStop(1, 'rgba(20,26,20,0.8)')
    ctx.fillStyle = glass
    ctx.fill()

    // energy fill
    ctx.save()
    this.capsule(vx + 3, g.top + 3, g.vw - 6, g.vh - 6)
    ctx.clip()
    const amp = g.vw * (running ? 0.035 : paused ? 0.01 : 0.006) * (0.5 + this.level)
    ctx.beginPath()
    ctx.moveTo(vx, g.bottom + 4)
    for (let k = 0; k <= 24; k++) {
      const x = vx + (g.vw * k) / 24
      const y =
        surfaceY +
        Math.sin(k * 0.55 + t * 2.1 + br * 0.3) * amp +
        Math.sin(k * 1.3 - t * 1.4) * amp * 0.5
      ctx.lineTo(x, y)
    }
    ctx.lineTo(vx + g.vw, g.bottom + 4)
    ctx.closePath()
    const liquid = ctx.createLinearGradient(0, surfaceY, 0, g.bottom)
    liquid.addColorStop(0, this.color(0.55 + I * 0.3, 0.15))
    liquid.addColorStop(0.25, this.color(0.35 + I * 0.15))
    liquid.addColorStop(1, `rgba(16,46,44,${0.7 - this.warm * 0.3})`)
    ctx.fillStyle = liquid
    ctx.fill()

    ctx.globalCompositeOperation = 'lighter'
    const rise = running ? t : br * 0.05
    for (let k = 0; k < 18; k++) {
      const by = g.bottom - (((hash(k * 2.9) + rise * (0.05 + hash(k) * 0.08)) % 1) * (g.bottom - surfaceY))
      const bx = vx + g.vw * (0.18 + hash(k * 7.3) * 0.64) + Math.sin(rise * 2 + k) * 2
      if (by < surfaceY + 2) continue
      ctx.fillStyle = this.color(0.25 + I * 0.4, 0.5)
      ctx.fillRect(bx, by, 1.4, 1.4)
    }
    const surfGlow = ctx.createLinearGradient(0, surfaceY - 10, 0, surfaceY + 14)
    surfGlow.addColorStop(0, this.color(0))
    surfGlow.addColorStop(0.5, this.color(0.35 * I + D * 0.4, 0.4))
    surfGlow.addColorStop(1, this.color(0))
    ctx.fillStyle = surfGlow
    ctx.fillRect(vx, surfaceY - 10, g.vw, 24)
    ctx.restore()

    // glass highlights
    ctx.globalCompositeOperation = 'source-over'
    this.capsule(vx, g.top, g.vw, g.vh)
    ctx.strokeStyle = `rgba(${BONE},0.2)`
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = `rgba(${BONE},0.06)`
    ctx.fillRect(vx + g.vw * 0.16, g.top + g.vw * 0.5, g.vw * 0.06, g.vh - g.vw)

    // measure ticks
    ctx.strokeStyle = `rgba(${BONE},0.22)`
    ctx.beginPath()
    for (let k = 1; k < 10; k++) {
      const y = g.bottom - g.vw * 0.15 - ((g.vh - g.vw * 0.3) * k) / 10
      const len = k % 5 === 0 ? g.vw * 0.18 : g.vw * 0.09
      ctx.moveTo(vx + g.vw - 2, y)
      ctx.lineTo(vx + g.vw - 2 - len, y)
    }
    ctx.stroke()

    // bronze caps
    const cap = (y: number, flip: boolean) => {
      const cw = g.vw * 1.5
      const ch = g.vw * 0.32
      const y0 = flip ? y - ch * 0.35 : y - ch * 0.65
      const grd = ctx.createLinearGradient(g.cx - cw / 2, 0, g.cx + cw / 2, 0)
      grd.addColorStop(0, 'rgb(52,44,28)')
      grd.addColorStop(0.35, 'rgb(150,120,72)')
      grd.addColorStop(0.6, 'rgb(112,100,70)')
      grd.addColorStop(1, 'rgb(44,38,24)')
      ctx.fillStyle = grd
      ctx.beginPath()
      if (flip) {
        ctx.moveTo(g.cx - cw * 0.36, y0)
        ctx.lineTo(g.cx + cw * 0.36, y0)
        ctx.lineTo(g.cx + cw / 2, y0 + ch)
        ctx.lineTo(g.cx - cw / 2, y0 + ch)
      } else {
        ctx.moveTo(g.cx - cw / 2, y0)
        ctx.lineTo(g.cx + cw / 2, y0)
        ctx.lineTo(g.cx + cw * 0.36, y0 + ch)
        ctx.lineTo(g.cx - cw * 0.36, y0 + ch)
      }
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = `rgba(${BONE},0.18)`
      ctx.stroke()
      ctx.strokeStyle = 'rgba(20,18,12,0.65)'
      ctx.beginPath()
      ctx.moveTo(g.cx - cw * 0.38, y0 + ch / 2)
      ctx.lineTo(g.cx + cw * 0.38, y0 + ch / 2)
      ctx.stroke()
      ctx.fillStyle = `rgba(${BONE},0.35)`
      for (const s of [-0.3, 0, 0.3]) ctx.fillRect(g.cx + cw * s - 1, y0 + ch * 0.25 - 1, 2, 2)
    }
    cap(g.top + g.vw * 0.12, false)
    cap(g.bottom - g.vw * 0.12, true)

    // crystal above
    const cy = g.crystalY + Math.sin(br * 0.9) * g.S * 0.01 * (paused ? 0.4 : 1)
    const cs = g.S * 0.05
    const lit = clamp(this.level * 0.7 + I * 0.2 + D, 0, 1.4)
    ctx.globalCompositeOperation = 'lighter'
    const cg = ctx.createRadialGradient(g.cx, cy, 0, g.cx, cy, cs * (3 + lit * 3 + D * 6))
    cg.addColorStop(0, this.color(0.3 + lit * 0.4, 0.5))
    cg.addColorStop(1, this.color(0))
    ctx.fillStyle = cg
    ctx.beginPath()
    ctx.arc(g.cx, cy, cs * (3 + lit * 3 + D * 6), 0, Math.PI * 2)
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
    const sway = Math.sin(br * 0.5) * cs * 0.25
    ctx.beginPath()
    ctx.moveTo(g.cx, cy - cs * 1.9)
    ctx.lineTo(g.cx + cs * 0.62 + sway * 0.2, cy)
    ctx.lineTo(g.cx, cy + cs * 1.3)
    ctx.lineTo(g.cx - cs * 0.62 + sway * 0.2, cy)
    ctx.closePath()
    const cgr = ctx.createLinearGradient(g.cx - cs, cy - cs, g.cx + cs, cy + cs)
    cgr.addColorStop(0, this.color(0.95, 0.35 + lit * 0.3))
    cgr.addColorStop(1, `rgba(16,52,50,0.9)`)
    ctx.fillStyle = cgr
    ctx.fill()
    ctx.strokeStyle = `rgba(230,255,250,${0.25 + lit * 0.3})`
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(g.cx, cy - cs * 1.9)
    ctx.lineTo(g.cx + sway * 0.2, cy + cs * 1.3)
    ctx.strokeStyle = `rgba(230,255,250,0.2)`
    ctx.stroke()

    // thread of energy from vessel to crystal
    if (this.level > 0.05) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.strokeStyle = this.color(0.15 + this.level * 0.35 * I)
      ctx.lineWidth = 1
      ctx.beginPath()
      const top = g.top + g.vw * 0.02
      for (let k = 0; k <= 10; k++) {
        const y = mix(top, cy + cs * 1.3, k / 10)
        const x = g.cx + Math.sin(k * 1.4 + t * 6) * 2 * (running ? 1 : 0.2)
        if (k === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }

    // discharge
    if (D > 0) {
      ctx.globalCompositeOperation = 'lighter'
      const beam = ctx.createLinearGradient(g.cx - g.S * 0.1, 0, g.cx + g.S * 0.1, 0)
      beam.addColorStop(0, this.color(0))
      beam.addColorStop(0.5, this.color(0.35 * D, 0.5))
      beam.addColorStop(1, this.color(0))
      ctx.fillStyle = beam
      ctx.fillRect(g.cx - g.S * 0.1, 0, g.S * 0.2, cy)
      ctx.fillStyle = this.color(0.12 * D * D, 0.3)
      ctx.fillRect(0, 0, w, h)
      const ringR = (1 - D) * g.S * 1.1
      ctx.strokeStyle = this.color(0.6 * D, 0.5)
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.ellipse(g.cx, cy, ringR, ringR * 0.45, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    if (this.burst.length) {
      ctx.globalCompositeOperation = 'lighter'
      for (const b of this.burst) {
        ctx.fillStyle = this.color(b.life * 0.9, 0.6)
        ctx.fillRect(b.x - 1, b.y - 1, 2, 2)
      }
    }

    // dust
    ctx.globalCompositeOperation = 'lighter'
    for (let k = 0; k < 40; k++) {
      const x = (((hash(k * 3.1) + br * 0.004 * (1 + hash(k))) % 1) + 1) % 1
      const y = (((hash(k * 7.7) + br * 0.002) % 1) + 1) % 1
      ctx.fillStyle = `rgba(${BONE},${(0.06 + 0.2 * (0.5 + 0.5 * Math.sin(br * 0.7 + k))).toFixed(3)})`
      ctx.fillRect(x * w, y * h, 1.2, 1.2)
    }
    ctx.globalCompositeOperation = 'source-over'
  }
}
