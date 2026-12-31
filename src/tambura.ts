import { context } from './sound'

const PARTIALS = 32, SECONDS = 9, GAP = 1.15

/**
 * One plucked string. What makes a tambura shimmer is the jīvari: the curved bridge feeds energy
 * upwards, so higher partials bloom one after another instead of dying first. Each partial here
 * therefore swells at its own moment, then fades.
 */
export function pluck(freq: number, rate: number): Float32Array<ArrayBuffer> {
  const n = Math.floor(rate * SECONDS), out = new Float32Array(n)
  for (let h = 1; h <= PARTIALS; h++) {
    const f = freq * h * Math.sqrt(1 + 0.00004 * h * h)
    if (f > rate / 2.3 || f > 7000) break
    const amp = (h === 1 ? 0.9 : h <= 3 ? 1.2 : 1) / Math.pow(h, 0.66)
    const bloom = 0.012 + 0.05 * h, decay = 4.8 / (1 + 0.045 * h)
    const w = (2 * Math.PI * f) / rate, k = 2 * Math.cos(w), phase = (h * 2.399) % (2 * Math.PI)
    let a = Math.sin(phase - w), b = Math.sin(phase - 2 * w)
    const rise = Math.exp(-1 / (rate * bloom)), fall = Math.exp(-1 / (rate * decay))
    let up = 1, down = 1
    for (let i = 0; i < n; i++) {
      const s = k * a - b; b = a; a = s
      up *= rise; down *= fall
      out[i] += s * amp * (0.25 + 0.75 * (1 - up)) * down
    }
  }
  let peak = 0
  for (const x of out) peak = Math.max(peak, Math.abs(x))
  const att = rate * 0.004, rel = rate * 0.5
  for (let i = 0; i < n; i++) out[i] *= (0.9 / peak) * Math.min(1, i / att, (n - i) / rel)
  return out
}

/** Pa, Sa, Sa, low Sa, over and over. */
export class Tambura {
  private out?: GainNode
  private body?: AudioNode
  private bufs: AudioBuffer[] = []
  private hz = 0
  private timer = 0
  private at = 0
  private step = 0
  on = false
  volume = 0.5

  private tune(sa: number, ctx: AudioContext) {
    if (sa === this.hz) return
    this.hz = sa
    this.bufs = [sa * 0.75, sa, sa * 1.0012, sa / 2].map((f) => {
      const d = pluck(f, ctx.sampleRate), b = ctx.createBuffer(1, d.length, ctx.sampleRate)
      b.copyToChannel(d, 0)
      return b
    })
  }
  start(sa: number) {
    const ctx = context()
    void ctx.resume()
    this.tune(sa, ctx)
    if (this.on) return
    this.on = true
    this.out = ctx.createGain()
    this.out.gain.setValueAtTime(0, ctx.currentTime)
    this.out.gain.linearRampToValueAtTime(this.level(), ctx.currentTime + 1)
    this.out.connect(this.resonator(ctx))
    this.at = ctx.currentTime + 0.05
    this.step = 0
    this.fill()
    this.timer = window.setInterval(() => this.fill(), 500)
  }
  /** The gourd and the bridge: more weight below, more buzz above, held together so it stays full without peaking. */
  private resonator(ctx: AudioContext): AudioNode {
    if (this.body) return this.body
    const low = ctx.createBiquadFilter(), buzz = ctx.createBiquadFilter(), hold = ctx.createDynamicsCompressor()
    low.type = 'lowshelf'; low.frequency.value = 240; low.gain.value = 5
    buzz.type = 'peaking'; buzz.frequency.value = 1300; buzz.Q.value = 0.7; buzz.gain.value = 4
    hold.threshold.value = -20; hold.ratio.value = 3; hold.attack.value = 0.02; hold.release.value = 0.4
    low.connect(buzz).connect(hold).connect(ctx.destination)
    return this.body = low
  }
  /** Schedule a few seconds ahead so background-tab throttling leaves no holes. */
  private fill() {
    const ctx = context()
    if (this.at < ctx.currentTime) this.at = ctx.currentTime + 0.05
    while (this.at < ctx.currentTime + 4) {
      const s = ctx.createBufferSource(), pan = ctx.createStereoPanner(), i = this.step++ % 4
      s.buffer = this.bufs[i]
      pan.pan.value = [-0.25, 0.1, 0.2, -0.1][i]
      s.connect(pan).connect(this.out!)
      s.start(this.at)
      this.at += i === 3 ? GAP * 1.35 : GAP
    }
  }
  private level() { return 0.42 * this.volume ** 1.5 }
  setVolume(v: number) {
    this.volume = v
    if (this.out) this.out.gain.setTargetAtTime(this.level(), context().currentTime, 0.05)
  }
  stop() {
    if (!this.on) return
    this.on = false
    clearInterval(this.timer)
    const g = this.out!, t = context().currentTime
    g.gain.cancelScheduledValues(t)
    g.gain.setTargetAtTime(0, t, 0.25)
    setTimeout(() => g.disconnect(), 1500)
  }
}

const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
export const noteName = (hz: number) => NAMES[((Math.round(12 * Math.log2(hz / 440)) + 9) % 12 + 12) % 12]
