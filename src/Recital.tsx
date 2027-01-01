import { Fragment, memo, useEffect, useMemo, useRef, useState } from 'react'
import { EditLine, MyChanges, RepeatLines } from './Changes'
import { Emblem } from './Emblem'
import { Easel, pictures } from './Picture'
import { ink, placeOf, Progress, Speed, Transport, useKeys, type ModeProps } from './Reader'
import { written, type Said } from './mine'
import { samasa, tapWord, type Members } from './samasa'
import { useSaved } from './settings'
import { TamburaControl } from './TamburaControl'
import { Sung } from './Sung'
import { show } from './translit'
import type { Book, Line, Script } from './types'

/** The whole text on one long scroll, moving in time with the chant. */
export function Recital({ book, player, v, scripts, busy, openVerses, openAbout }: ModeProps) {
  const { rate, setRate, control } = Speed(player)
  const [voice, setVoice] = useSaved('voice', true)
  const chanted = book.lines.some((l) => l.audio)
  const [tapping, setTapping] = useSaved('tap', false), [art, setArt] = useSaved('pictures', true)
  const silent = !chanted || !voice, tap = silent && tapping
  const [open, setOpen] = useState<number>()                       // the line whose options are showing
  const [panel, setPanel] = useState<{ what: 'edit' | 'repeat'; line: number } | { what: 'mine' }>()
  const box = useRef<HTMLDivElement>(null)
  const heldUntil = useRef(0)
  useEffect(() => { player.setRange(); player.setOptions({ rate, repeat: 1, turn: false, voice, tap, mine: true }) }, [player, rate, voice, tap])
  useEffect(() => {
    if (!v.playing) return
    let lock: WakeLockSentinel | undefined, gone = false
    navigator.wakeLock?.request('screen').then((l) => { if (gone) void l.release(); else lock = l }).catch(() => {})
    return () => { gone = true; void lock?.release() }
  }, [v.playing])

  // Hold the current line still in the lit part of the page, then glide to the next as this one ends.
  useEffect(() => {
    const el = box.current!, still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0, pos = el.scrollTop, first = true
    const place = (i: number) => {
      const row = el.querySelector<HTMLElement>(`[data-line="${i}"]`)
      return row ? row.offsetTop + row.offsetHeight / 2 : 0
    }
    const frame = () => {
      raf = requestAnimationFrame(frame)
      if (performance.now() < heldUntil.current) { pos = el.scrollTop; return }
      const { line, t } = player.view, l = player.lines[line], a = place(line)
      const then = player.after()?.line ?? line, b = then > line ? place(then) : a
      const left = (l.dur - t) / player.speed(line), k = still || player.opt.tap ? 0 : Math.max(0, 1 - left / 0.5)
      // The title page stays up until the recital begins.
      const goal = line === 0 && t === 0 && !player.view.playing ? 0 : a + (b - a) * k * k * 0.5 - el.clientHeight * 0.4
      const target = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, goal))
      pos = first || still ? target : pos + (target - pos) * 0.07
      first = false
      if (Math.abs(pos - el.scrollTop) > 0.5) el.scrollTop = pos
    }
    raf = requestAnimationFrame(frame)
    // Scrolling by hand wins for a few seconds, then the text finds its place again.
    const hold = () => { heldUntil.current = performance.now() + (player.view.playing ? 4000 : 1e9) }
    el.addEventListener('wheel', hold, { passive: true }); el.addEventListener('touchmove', hold, { passive: true })
    return () => { cancelAnimationFrame(raf); el.removeEventListener('wheel', hold); el.removeEventListener('touchmove', hold) }
  }, [player])
  useEffect(() => { heldUntil.current = 0 }, [v.playing, v.line])

  const seek = (i: number) => { heldUntil.current = 0; player.seek(i) }
  const beat = () => { player.tap(); if (player.hasPace && rate !== 'mine') setRate('mine') }
  const before = player.shown(v.line - 1, -1), then = player.shown(v.line + 1)
  const back = before !== undefined ? () => seek(before) : undefined
  const next = then !== undefined ? () => seek(then) : undefined
  const marking = tap && v.playing
  useKeys(!busy && !panel, marking ? beat : player.toggle, back, next)
  const act = (what: 'hide' | 'repeat' | 'edit', line: number) => {
    setOpen(undefined)
    const { hidden } = player.mine
    if (what === 'hide') player.change({ hidden: hidden.includes(line) ? hidden.filter((i) => i !== line) : [...hidden, line] })
    else { player.pause(); setPanel({ what, line }) }
  }
  const put = (line: number, words: Said[]) => { player.pause(); player.setWords(line, words) }
  // While tapping a pace, the whole text is the button.
  const onTap = (e: React.MouseEvent) => {
    if (performance.now() - swiped < 400) { e.stopPropagation(); return }
    if (marking && !(e.target as HTMLElement).closest('.tray, .more, .open')) { e.stopPropagation(); beat() }
  }
  const loop = player.loopAt(v.line)
  const verse = player.lines[v.line].verse
  const pics = pictures(book).some(Boolean), drawn = pics && art

  return (
    <>
      <div className={`stage ${drawn ? '' : 'solo'} ${marking ? 'marking' : ''}`} onClickCapture={onTap}>
        {drawn && <div className="easel"><Easel book={book} line={v.line} /></div>}
        <div className="scroll" ref={box} tabIndex={0} aria-label="Text">
          <div className="titlepage">
            <Emblem petals={book.verses.length} />
            <p className={`t ${book.lang === 'ta' ? 'taml' : 'deva'}`} lang={book.lang}>{book.title}</p>
            {book.name !== book.title && <p className="n">{book.name}</p>}
          </div>
          {book.verses.map((x) => (
            <section key={x.i} className={`verse ${x.i === verse.i ? 'here' : ''}`}>
              {(x.i === 0 || book.verses[x.i - 1].section !== x.section) && x.section && <h2>{x.section}</h2>}
              <div className="lines-of">
                <span className="num">{x.n ?? x.i + 1}</span>
                {player.lines.slice(x.first, book.verses[x.i + 1]?.first).map((l) => (
                  <Row key={l.i} line={l} book={book} scripts={scripts} seek={seek}
                    t={l.i < v.line ? Infinity : l.i > v.line ? -1 : v.t} now={l.i === v.line}
                    hidden={player.hides(l.i)} looped={!!player.loopAt(l.i)} times={player.mine.loops.find((x) => x.from === l.i)?.times} open={open === l.i} more={setOpen} act={act} put={put} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
      <footer>
        <Progress at={(v.line + Math.min(1, v.t / player.lines[v.line].dur)) / player.lines.length} label={marking ? 'Tap the text as you finish each line' : placeOf(book, verse) + (loop ? `, ${v.round + 1} of ${loop.times}` : '')} />
        {v.error && <p className="err" role="alert">{v.error}</p>}
        <div className="bar">
          <div className="tools left">
            {chanted && <button role="switch" aria-checked={voice} onClick={() => setVoice(!voice)}><span className="track" aria-hidden="true" />Chant</button>}
            {silent && <button role="switch" aria-checked={tapping} onClick={() => setTapping(!tapping)}><span className="track" aria-hidden="true" />Tap my pace</button>}
            {pics && <button role="switch" aria-checked={art} onClick={() => setArt(!art)}><span className="track" aria-hidden="true" />Pictures</button>}
            <TamburaControl book={book} />
          </div>
          <Transport playing={v.playing} toggle={player.toggle} back={back} next={next} unit="line" />
          <div className="tools right">
            {control}
            <button onClick={() => { player.pause(); setPanel({ what: 'mine' }) }}>My changes</button>
            <button onClick={openVerses}>Verses</button>
            <button onClick={openAbout}>About</button>
          </div>
        </div>
      </footer>
      {panel?.what === 'edit' && <EditLine {...{ book, player, scripts }} line={panel.line} onClose={() => setPanel(undefined)} />}
      {panel?.what === 'repeat' && <RepeatLines {...{ book, player, scripts }} line={panel.line} onClose={() => setPanel(undefined)} />}
      {panel?.what === 'mine' && <MyChanges {...{ book, player, scripts }} onClose={() => setPanel(undefined)} />}
    </>
  )
}

/** Only the lines that change re-render while the text plays. */
const Row = memo(function Row({ line, book, scripts, t, now, seek, hidden, times, looped, open, more, act, put }: {
  line: Line; book: Book; scripts: Script[]; t: number; now: boolean; seek: (i: number) => void
  hidden: boolean; /** on the first line of a repeat */ times?: number; looped: boolean; open: boolean; more: (i?: number) => void; act: (what: 'hide' | 'repeat' | 'edit', i: number) => void; put: (i: number, words: Said[]) => void
}) {
  const text = useMemo(() => scripts.map((s) => line.words.map((w) => show(written(w), book.lang, s))), [line, book, scripts.join()])
  const draw = (i: number, s: Script) => <Sung text={written(line.words[i])} lang={book.lang} script={s} />
  // With its options open, a tap on a long word opens it into its samasa members, and a tap on a piece joins them again.
  const [known, setKnown] = useState<Members>()
  useEffect(() => { if (open) samasa(book)?.then(setKnown, () => {}) }, [open, book])
  const taps = useMemo(() => (open && known ? line.words.map((_, i) => tapWord(line.words, i, known)) : []), [open, known, line])
  const from = useRef<{ x: number; y: number; dx: number }>(undefined)
  const move = (e: React.PointerEvent<HTMLElement>) => {
    const f = from.current
    if (!f) return
    const dx = e.clientX - f.x
    if (!f.dx && (Math.abs(dx) < 10 || Math.abs(dx) < 1.5 * Math.abs(e.clientY - f.y))) return
    f.dx = dx
    e.currentTarget.style.translate = `${Math.max(-60, Math.min(60, dx))}px`
  }
  const drop = (e: React.PointerEvent<HTMLElement>) => {
    const dx = from.current?.dx ?? 0
    from.current = undefined
    e.currentTarget.style.translate = ''
    if (e.type === 'pointerup' && Math.abs(dx) > 40) { swiped = performance.now(); more(open ? undefined : line.i) }
  }
  const swipe = { onPointerDown: (e: React.PointerEvent) => { if (e.isPrimary) from.current = { x: e.clientX, y: e.clientY, dx: 0 } }, onPointerMove: move, onPointerUp: drop, onPointerCancel: drop, onPointerLeave: drop }
  const body = <>
    {scripts.map((s, si) => (
      <span key={s} className={`${s} ${si ? 'sub' : ''}`} lang={s === 'deva' ? 'sa' : s === 'taml' ? 'ta' : `${book.lang}-Latn`}>
        {text[si].map((w, i) => <Fragment key={i}>{taps[i]
          ? <button {...ink(line.times[i], t)} data-cut aria-label={`${line.words[i].of ? 'Join' : 'Split'} ${w}`} onClick={() => put(line.i, taps[i]!)}>{draw(i, s)}</button>
          : <span {...ink(line.times[i], t)}>{draw(i, s)}</span>}{' '}</Fragment>)}
      </span>
    ))}
    {hidden && <span className="tagged">Hidden</span>}
  </>
  return (
    <div className={`rowbox ${hidden ? 'hid' : ''} ${looped ? 'looped' : ''} ${now ? 'cur' : ''}`} data-line={line.i}>
      {times && <p className="times">Sung {times} times</p>}
      {open ? <div className={`row open ${now ? 'now' : ''}`} {...swipe}>{body}</div>
        : <button className={`row ${now ? 'now' : t === Infinity ? 'past' : ''}`} aria-current={now || undefined} onClick={() => seek(line.i)} {...swipe}>{body}</button>}
      <button className="more" aria-label={`Options for line ${line.i + 1}`} aria-expanded={open} onClick={() => more(open ? undefined : line.i)}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M5 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" /></svg></button>
      {open && <div className="tray">
        {taps.some(Boolean) && <p className="hint">{[line.words.some((w, i) => taps[i] && !w.of) && 'Tap an underlined word to split it.', line.words.some((w) => w.of) && 'Tap a piece to join it again.'].filter(Boolean).join(' ')}</p>}
        <button onClick={() => act('hide', line.i)}>{hidden ? 'Show' : 'Hide'}</button>
        <button onClick={() => act('repeat', line.i)}>Repeat</button>
        <button onClick={() => act('edit', line.i)}>Edit</button>
      </div>}
    </div>
  )
}, (a, b) => a.line === b.line && a.t === b.t && a.now === b.now && a.hidden === b.hidden && a.times === b.times && a.looped === b.looped && a.open === b.open && a.scripts.join() === b.scripts.join())

/** When a line was last swiped: the click some browsers send after a swipe is not a tap. */
let swiped = 0
