import { keep, load, withWords, type Mine, type Said } from './mine'
import type { Book, Line } from './types'

/** A multiple of the standard timing, or the reader’s own tapped pace. */
export type Rate = number | 'mine'
export interface Options { rate: Rate; repeat: number; turn: boolean; /** false: recorded lines scroll in time, unheard */ voice: boolean; /** each line waits for a tap, which sets its pace */ tap: boolean; /** leave out hidden lines and play repeats */ mine: boolean }
export interface View {
  line: number
  /** seconds into the line, at normal speed */ t: number
  playing: boolean
  /** chant: the line is sounding or scrolling. turn: silent gap for you to recite. */ phase: 'chant' | 'turn'
  /** times this repeat has already been sung */ round: number
  error?: string
}
const paceKey = (id: string) => `sloka.pace.${id}`

/** One clock for both kinds of book: recorded lines follow the audio, silent lines follow the timer. */
export class Player {
  view: View = { line: 0, t: 0, playing: false, phase: 'chant', round: 0 }
  opt: Options = { rate: 1, repeat: 1, turn: false, voice: true, tap: false, mine: false }
  lines: Line[]
  private subs = new Set<() => void>()
  private el = new Audio()
  private urls = new Map<number, Promise<string>>()
  private timer = 0
  private last = 0
  private pass = 0
  private loaded = -1
  private token = 0
  /** seconds spent on this line by the clock */ private spent = 0
  private fresh = true
  private opener?: number
  /** seconds for each line, as tapped; 0 where it has not been */ private saved: number[]
  mine: Mine
  /** Workbench plays one verse and stops. Undefined plays to the end of the book. */
  private range?: [number, number]

  constructor(public book: Book) {
    this.mine = load(book)
    this.lines = withWords(book, this.mine.words)
    this.saved = this.readPace()
    this.el.preservesPitch = true
    this.el.onended = () => { if (this.view.playing && this.view.phase === 'chant') this.lineDone() }
  }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  get = () => this.view
  private set(v: Partial<View>) { this.view = { ...this.view, ...v }; this.subs.forEach((f) => f()) }

  private readPace(): number[] {
    try { const x = JSON.parse(localStorage.getItem(paceKey(this.book.id)) ?? '[]'); return Array.isArray(x) && x.length === this.lines.length && x.every((n) => n >= 0) ? x : [] } catch { return [] }
  }
  get hasPace() { return this.saved.some((n) => n > 0) }
  /** How fast a line runs against its own timing. Fill, scroll and chant all follow this one number. */
  speed(i = this.view.line) {
    if (this.opt.rate !== 'mine') return this.opt.rate
    if (!this.hasPace) return 1
    if (this.saved[i]) return this.lines[i].dur / this.saved[i]
    // a line not yet tapped takes the average pace of those that were
    let took = 0, usual = 0
    this.saved.forEach((n, j) => { if (n) { took += n; usual += this.lines[j].dur } })
    return usual / took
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
    const over = !this.after() && this.view.t >= this.lines[this.view.line].dur - 0.05, first = this.range?.[0] ?? 0
    if (over || this.hides(this.view.line)) {
      const line = (over ? undefined : this.shown(this.view.line + 1)) ?? this.shown(first)
      if (line === undefined) return this.set({ error: 'Every line is hidden. Swipe a line and choose Show to bring it back.' })
      this.view = { ...this.view, line, t: 0, phase: 'chant', round: 0 }; this.spent = 0
    }
    this.fresh = true; this.opener = undefined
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
      const then = this.after(); if (then) this.url(then.line)?.catch(() => {})
    } catch {
      if (my !== this.token) return
      this.pause()
      this.set({ error: 'This line’s audio could not be played. Check your connection, then press play again.' })
    }
  }

  private tick = () => {
    const now = performance.now(), real = (now - this.last) / 1000, dt = real * this.speed()
    this.last = now; this.spent += real
    const { line, t, phase } = this.view, l = this.lines[line]
    if (phase === 'turn') { if (t + dt >= l.dur) this.next(); else this.set({ t: t + dt }) }
    else if (l.audio && this.opt.voice) { if (this.loaded === line && !this.el.paused) this.set({ t: this.el.currentTime }) }
    else if (this.opt.tap) { if (t < l.dur) this.set({ t: Math.min(l.dur, t + dt) }) }
    else if (t + dt >= l.dur) this.lineDone()
    else this.set({ t: t + dt })
  }
  private lineDone() { if (this.opt.turn) { this.last = performance.now(); this.set({ phase: 'turn', t: 0 }) } else this.next() }
  private next() {
    if (++this.pass < this.opt.repeat) return this.go(this.view.line, true, this.view.round)
    this.pass = 0
    const then = this.after()
    if (then) return this.go(then.line, true, then.round)
    this.pause()
    this.set({ phase: 'chant', t: this.lines[this.view.line].dur })
  }
  private go(line: number, keepPass = false, round = 0) {
    if (!keepPass) this.pass = 0
    this.spent = 0
    this.set({ line, t: 0, phase: 'chant', round, error: undefined })
    if (this.view.playing) { this.last = performance.now(); void this.sound() }
  }
  seek = (line: number) => this.go(Math.max(0, Math.min(this.lines.length - 1, line)))

  // ---- the reader's own pace, tapped while reciting without the chant ----
  /** The line is finished: keep how long it took, and move on. */
  tap = () => {
    if (!this.view.playing || !this.opt.tap) return
    const now = performance.now(), took = this.spent + (now - this.last) / 1000, i = this.view.line, l = this.lines[i]
    if (took < 0.4) return                            // a second tap by accident
    if (!this.saved.length) this.saved = this.lines.map(() => 0)
    this.saved[i] = +took.toFixed(2)
    // The first line after pressing play also holds the moment taken to begin, so it is never slower than the next.
    if (this.opener !== undefined && this.opener !== i) this.saved[this.opener] = Math.min(this.saved[this.opener], +(took / l.dur * this.lines[this.opener].dur).toFixed(2))
    this.opener = this.opener === undefined && this.fresh ? i : undefined
    this.fresh = false
    this.keepPace()
    this.next()
  }
  private keepPace() { try { localStorage.setItem(paceKey(this.book.id), JSON.stringify(this.saved)) } catch { /* storage is off; keep for this visit */ } }
  forgetPace() { this.saved = []; this.keepPace(); this.set({}) }

  // ---- the reader's own changes ----
  /** Every change goes through here, so what is on screen and what is remembered never differ. */
  change(m: Partial<Mine>) {
    const was = this.lines[this.view.line]
    this.mine = { ...this.mine, ...m }
    keep(this.book, this.mine)
    this.lines = withWords(this.book, this.mine.words, this.lines)
    if (this.lines[this.view.line] !== was) { this.pause(); this.set({ t: 0, phase: 'chant' }) }
    this.set({})
    if (this.view.playing && this.hides(this.view.line)) this.next()
  }
  /** Give a line these words, or its own again. */
  setWords(line: number, w?: Said[]) {
    const all = { ...this.mine.words }
    if (w && JSON.stringify(w) !== JSON.stringify(this.book.lines[line].words.map((x) => x.w))) all[line] = w; else delete all[line]
    this.change({ words: all })
  }
  hides(i: number) { return this.opt.mine && this.mine.hidden.includes(i) }
  loopAt(i: number) { return this.opt.mine ? this.mine.loops.find((l) => i >= l.from && i <= l.to) : undefined }
  /** The first line from `i` on that is not hidden; going back when `step` is -1. */
  shown(i: number, step = 1): number | undefined {
    for (; i >= 0 && i <= this.end; i += step) if (!this.hides(i)) return i
  }
  /** What is sung after this line: the next one, or the top of a repeat. */
  after(): { line: number; round: number } | undefined {
    const { line, round } = this.view, loop = this.loopAt(line), n = this.shown(line + 1)
    if (loop && (n === undefined || n > loop.to) && round + 1 < loop.times) return { line: this.shown(loop.from) ?? line, round: round + 1 }
    return n === undefined ? undefined : { line: n, round: loop && n <= loop.to ? round : 0 }
  }

  destroy() {
    this.pause(); this.el.removeAttribute('src')
    for (const p of this.urls.values()) p.then(URL.revokeObjectURL, () => {})
    this.urls.clear()
  }
}
