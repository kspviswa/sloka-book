import type { Book, Line } from './types'

/** A multiple of the standard timing, or the reader’s own tapped pace. */
export type Rate = number | 'mine'
export interface Options { rate: Rate; repeat: number; turn: boolean; /** false: recorded lines scroll in time, unheard */ voice: boolean }
export interface View {
  line: number
  /** seconds into the line, at normal speed */ t: number
  playing: boolean
  /** chant: the line is sounding or scrolling. turn: silent gap for you to recite. */ phase: 'chant' | 'turn'
  pace: boolean
  error?: string
}
const paceKey = (id: string) => `sloka.pace.${id}`

/** One clock for both kinds of book: recorded lines follow the audio, silent lines follow the timer. */
export class Player {
  view: View = { line: 0, t: 0, playing: false, phase: 'chant', pace: false }
  opt: Options = { rate: 1, repeat: 1, turn: false, voice: true }
  lines: Line[]
  private subs = new Set<() => void>()
  private el = new Audio()
  private urls = new Map<number, Promise<string>>()
  private timer = 0
  private last = 0
  private pass = 0
  private loaded = -1
  private token = 0
  private taps: number[] = []
  /** seconds for each line, as tapped */ private saved: number[]
  /** Workbench plays one verse and stops. Undefined plays to the end of the book. */
  private range?: [number, number]

  constructor(public book: Book) {
    this.lines = book.lines
    this.saved = this.readPace()
    this.el.preservesPitch = true
    this.el.onended = () => { if (this.view.playing && this.view.phase === 'chant') this.lineDone() }
  }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  get = () => this.view
  private set(v: Partial<View>) { this.view = { ...this.view, ...v }; this.subs.forEach((f) => f()) }

  private readPace(): number[] {
    try { const x = JSON.parse(localStorage.getItem(paceKey(this.book.id)) ?? '[]'); return Array.isArray(x) && x.length === this.lines.length && x.every((n) => n > 0) ? x : [] } catch { return [] }
  }
  get hasPace() { return this.saved.length > 0 }
  /** How fast a line runs against its own timing. Fill, scroll and chant all follow this one number. */
  speed(i = this.view.line) {
    if (this.opt.rate !== 'mine') return this.opt.rate
    return this.hasPace ? this.lines[i].dur / this.saved[i] : 1
  }

  /** Whole-file fetch, so the offline cache can keep it. */
  private url(i: number): Promise<string> | undefined {
    const src = this.lines[i]?.audio
    if (!src) return
    let p = this.urls.get(i)
    if (!p) {
      p = fetch(src).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob() }).then((b) => URL.createObjectURL(b))
      p.catch(() => this.urls.delete(i))
      this.urls.set(i, p)
    }
    return p
  }

  setOptions(o: Partial<Options>) {
    const voice = this.opt.voice
    this.opt = { ...this.opt, ...o }
    this.el.playbackRate = this.speed()
    if (this.opt.voice !== voice) {
      // Carry on from the same place in the line, whichever clock takes over.
      this.last = performance.now()
      if (!this.opt.voice) { this.token++; this.el.pause() } else if (this.view.playing && this.view.phase === 'chant') void this.sound()
    }
    this.set({})
  }

  setRange(range?: [number, number]) {
    this.range = range
    this.pass = 0
    if (range && (this.view.line < range[0] || this.view.line > range[1])) this.seek(range[0])
  }
  private get end() { return this.range?.[1] ?? this.lines.length - 1 }

  play = async () => {
    if (this.view.pace) return
    if (this.view.line === this.end && this.view.t >= this.lines[this.view.line].dur - 0.05) this.view = { ...this.view, line: this.range?.[0] ?? 0, t: 0, phase: 'chant' }
    this.set({ playing: true, error: undefined })
    this.last = performance.now()
    clearInterval(this.timer)
    this.timer = window.setInterval(this.tick, 40)
    if (this.view.phase === 'chant') await this.sound()
  }
  pause = () => { this.token++; clearInterval(this.timer); this.el.pause(); this.set({ playing: false }) }
  toggle = () => (this.view.playing ? this.pause() : void this.play())

  private async sound() {
    const i = this.view.line, my = ++this.token, p = this.opt.voice ? this.url(i) : undefined
    if (!p) { this.el.pause(); return }
    try {
      const url = await p
      if (my !== this.token) return
      if (this.loaded !== i) { this.el.src = url; this.loaded = i }
      if (Math.abs(this.el.currentTime - this.view.t) > 0.15 || this.el.ended) this.el.currentTime = this.view.t
      this.el.playbackRate = this.speed()
      await this.el.play()
      this.url(i + 1)?.catch(() => {})
    } catch {
      if (my !== this.token) return
      this.pause()
      this.set({ error: 'This line’s audio could not be played. Check your connection, then press play again.' })
    }
  }

  private tick = () => {
    const now = performance.now(), dt = ((now - this.last) / 1000) * this.speed()
    this.last = now
    const { line, t, phase } = this.view, l = this.lines[line]
    if (phase === 'turn') { if (t + dt >= l.dur) this.next(); else this.set({ t: t + dt }) }
    else if (l.audio && this.opt.voice) { if (this.loaded === line && !this.el.paused) this.set({ t: this.el.currentTime }) }
    else if (t + dt >= l.dur) this.lineDone()
    else this.set({ t: t + dt })
  }
  private lineDone() { if (this.opt.turn) { this.last = performance.now(); this.set({ phase: 'turn', t: 0 }) } else this.next() }
  private next() {
    if (++this.pass < this.opt.repeat) return this.go(this.view.line, true)
    if (this.view.line < this.end) { this.pass = 0; return this.go(this.view.line + 1, true) }
    this.pass = 0
    this.pause()
    this.set({ phase: 'chant', t: this.lines[this.view.line].dur })
  }
  private go(line: number, keepPass = false) {
    if (!keepPass) this.pass = 0
    this.set({ line, t: 0, phase: 'chant', error: undefined })
    if (this.view.playing) { this.last = performance.now(); void this.sound() }
  }
  seek = (line: number) => { if (!this.view.pace) this.go(Math.max(0, Math.min(this.lines.length - 1, line))) }

  // ---- set your own pace ----
  startPace() {
    this.pause(); this.taps = []
    this.set({ line: 0, t: 0, phase: 'chant', pace: true })
    this.last = performance.now()
    this.timer = window.setInterval(() => this.set({ t: (performance.now() - this.last) / 1000 }), 40)
  }
  /** End of a line. True once the whole text has been timed. */
  tap = (): boolean => {
    const now = performance.now()
    this.taps.push(Math.max(0.6, (now - this.last) / 1000)); this.last = now
    if (this.view.line + 1 >= this.lines.length) return this.finishPace()
    this.set({ line: this.view.line + 1, t: 0 })
    return false
  }
  get tapped() { return this.taps.length }
  /** Lines not yet recited take the average pace of those that were. */
  finishPace(): boolean {
    const sum = (x: number[]) => x.reduce((a, b) => a + b, 0), ratio = (from: number) => sum(this.taps.slice(from)) / sum(this.lines.slice(from, this.taps.length).map((l) => l.dur))
    // The first line also holds the moment taken to begin, so it is never slower than the rest.
    if (this.taps.length > 1) this.taps[0] = Math.min(this.taps[0], ratio(1) * this.lines[0].dur)
    const all = ratio(0)
    this.saved = this.lines.map((l, i) => +(this.taps[i] ?? all * l.dur).toFixed(2))
    try { localStorage.setItem(paceKey(this.book.id), JSON.stringify(this.saved)) } catch { /* storage is off; keep for this visit */ }
    clearInterval(this.timer)
    this.set({ pace: false, line: 0, t: 0 })
    return true
  }
  cancelPace() { clearInterval(this.timer); this.set({ pace: false, line: 0, t: 0 }) }

  destroy() {
    this.pause(); this.el.removeAttribute('src')
    for (const p of this.urls.values()) p.then(URL.revokeObjectURL, () => {})
    this.urls.clear()
  }
}
