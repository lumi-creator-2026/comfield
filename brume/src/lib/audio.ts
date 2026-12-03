import { world } from './store'

/**
 * Procedural ambience — no audio files to download.
 * Waves (brown noise, slow swells), wind (band-passed noise), and the
 * crackle of heat (sparse filtered clicks). The heat value crossfades them.
 */
class Ambience {
  ctx: AudioContext | null = null
  master!: GainNode
  waves!: GainNode
  wind!: GainNode
  fire!: GainNode
  windFilter!: BiquadFilterNode
  on = false
  private timer = 0
  private raf = 0

  private noiseBuffer(ctx: AudioContext, brown: boolean) {
    const len = ctx.sampleRate * 4
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      if (brown) {
        last = (last + 0.02 * w) / 1.02
        d[i] = last * 3.5
      } else d[i] = w
    }
    return buf
  }

  private loop(buf: AudioBuffer) {
    const s = this.ctx!.createBufferSource()
    s.buffer = buf
    s.loop = true
    s.start()
    return s
  }

  private build() {
    // iOS 16.4+: 'ambient' follows the ring/silent switch and mixes with the user's music
    const nav = navigator as Navigator & { audioSession?: { type: string } }
    if (nav.audioSession) nav.audioSession.type = 'ambient'
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)

    const brown = this.noiseBuffer(ctx, true)
    const white = this.noiseBuffer(ctx, false)

    // waves: brown noise → lowpass, amplitude swells every ~7 s
    this.waves = ctx.createGain()
    const wl = ctx.createBiquadFilter()
    wl.type = 'lowpass'
    wl.frequency.value = 620
    const swell = ctx.createGain()
    swell.gain.value = 0.5
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.14
    const lfoAmt = ctx.createGain()
    lfoAmt.gain.value = 0.42
    lfo.connect(lfoAmt).connect(swell.gain)
    lfo.start()
    this.loop(brown).connect(wl).connect(swell).connect(this.waves).connect(this.master)

    // wind: white noise → bandpass with wandering centre
    this.wind = ctx.createGain()
    this.wind.gain.value = 0.05
    this.windFilter = ctx.createBiquadFilter()
    this.windFilter.type = 'bandpass'
    this.windFilter.frequency.value = 500
    this.windFilter.Q.value = 0.9
    this.loop(white).connect(this.windFilter).connect(this.wind).connect(this.master)

    // fire: low warm rumble + crackles
    this.fire = ctx.createGain()
    this.fire.gain.value = 0
    const rumble = ctx.createBiquadFilter()
    rumble.type = 'lowpass'
    rumble.frequency.value = 160
    const rg = ctx.createGain()
    rg.gain.value = 0.55
    this.loop(brown).connect(rumble).connect(rg).connect(this.fire).connect(this.master)
    const crackleBus = ctx.createBiquadFilter()
    crackleBus.type = 'highpass'
    crackleBus.frequency.value = 1400
    crackleBus.connect(this.fire)
    const crackle = () => {
      if (!this.ctx) return
      const n = 1 + Math.floor(Math.random() * 3)
      for (let i = 0; i < n; i++) {
        const s = ctx.createBufferSource()
        s.buffer = white
        const g = ctx.createGain()
        const t0 = ctx.currentTime + i * 0.02 + Math.random() * 0.03
        g.gain.setValueAtTime(0.0001, t0)
        g.gain.exponentialRampToValueAtTime(0.4 + Math.random() * 0.6, t0 + 0.002)
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.015 + Math.random() * 0.04)
        s.connect(g).connect(crackleBus)
        s.start(t0, Math.random() * 3, 0.08)
      }
      const rate = 0.08 + world.heat * 0.9
      this.timer = window.setTimeout(crackle, (120 + Math.random() * 700) / Math.max(rate, 0.08))
    }
    crackle()

    const update = () => {
      if (!this.ctx) return
      const now = this.ctx.currentTime
      const h = world.heat
      this.waves.gain.setTargetAtTime(0.55 * (1 - h) * (1 - world.passage * 0.5), now, 0.3)
      this.wind.gain.setTargetAtTime(0.06 * (1 - h) * (1 - world.passage * 0.6) + 0.01, now, 0.3)
      this.fire.gain.setTargetAtTime(0.5 * h, now, 0.3)
      this.windFilter.frequency.setTargetAtTime(380 + Math.sin(now * 0.3) * 160 + Math.sin(now * 0.07) * 120, now, 0.5)
      this.raf = requestAnimationFrame(update)
    }
    update()
  }

  toggle() {
    if (!this.ctx) this.build()
    const ctx = this.ctx!
    this.on = !this.on
    if (this.on) ctx.resume()
    this.master.gain.setTargetAtTime(this.on ? 0.9 : 0, ctx.currentTime, 0.4)
    if (!this.on) window.setTimeout(() => !this.on && ctx.suspend(), 1500)
    return this.on
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    clearTimeout(this.timer)
  }
}

export const ambience = new Ambience()
