import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { Dialog } from './Dialog'
import { Emblem } from './Emblem'
import { hasArt, ink, Progress, Speed, Transport, useKeys, VerseArt, type ModeProps } from './Reader'
import { useSaved } from './settings'
import { TamburaControl } from './TamburaControl'
import { show } from './translit'
import type { Book, Line, Script } from './types'

/** The whole text on one long scroll, moving in time with the chant. */
export function Recital({ book, player, v, scripts, busy, openVerses, openAbout }: ModeProps) {
  const { rate, setRate, control } = Speed(player)
  const [voice, setVoice] = useSaved('voice', true)
  const chanted = book.lines.some((l) => l.audio)
  const [pace, setPace] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const heldUntil = useRef(0)
  useEffect(() => { player.setRange(); player.setOptions({ rate, repeat: 1, turn: false, voice }) }, [player, rate, voice])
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
      const { line, t, pace } = player.view, l = player.lines[line], a = place(line)
      const b = line + 1 < player.lines.length ? place(line + 1) : a
      const left = (l.dur - t) / player.speed(line), k = still || pace ? 0 : Math.max(0, 1 - left / 0.5)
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
  const tap = () => { if (player.tap()) setRate('mine') }
  const back = v.line > 0 ? () => seek(v.line - 1) : undefined
  const next = v.line + 1 < player.lines.length ? () => seek(v.line + 1) : undefined
  useKeys(!busy && !pace, v.pace ? tap : player.toggle, back, next)
  const verse = player.lines[v.line].verse
  const pictures = useMemo(() => hasArt(book), [book])

  return (
    <>
      <div className={`stage ${pictures ? '' : 'solo'}`}>
        {pictures && <div className="easel"><VerseArt book={book} verse={verse} /></div>}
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
                    t={l.i < v.line ? Infinity : l.i > v.line || v.pace ? -1 : v.t} now={l.i === v.line} />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
      <footer>
        <Progress at={(v.line + Math.min(1, v.t / player.lines[v.line].dur)) / player.lines.length} label={`Verse ${verse.n ?? verse.i + 1} of ${book.verses.length}`} />
        {v.error && <p className="err" role="alert">{v.error}</p>}
        {v.pace ? (
          <div className="transport">
            <button className="play wide" onClick={tap}>{next ? 'Finished this line' : 'Finish'}</button>
            {next && player.tapped > 1 && <button className="plain" onClick={() => { player.finishPace(); setRate('mine') }}>Use this pace</button>}
            <button className="plain" onClick={() => player.cancelPace()}>Cancel</button>
          </div>
        ) : (
          <>
            <div className="bar">
              <div className="tools left">
                {chanted && <button role="switch" aria-checked={voice} onClick={() => setVoice(!voice)}><span className="track" aria-hidden="true" />Chant</button>}
                <TamburaControl book={book} />
              </div>
              <Transport playing={v.playing} toggle={player.toggle} back={back} next={next} unit="line" />
              <div className="tools right">
                {control}
                <button onClick={() => { player.pause(); setPace(true) }}>Set my pace</button>
                <button onClick={openVerses}>Verses</button>
                <button onClick={openAbout}>About</button>
              </div>
            </div>
          </>
        )}
      </footer>
      {pace && (
        <Dialog title="Set my pace" onClose={() => setPace(false)}>
          <p>Recite aloud and tap at the end of each line. Three or four lines are enough, or go to the end to time every line. Speed then changes to “My pace”, and the chant follows it too if it is on.</p>
          <div className="actions">
            <button className="gold-btn" onClick={() => { setPace(false); player.startPace() }}>Start reciting</button>
          </div>
        </Dialog>
      )}
    </>
  )
}

/** Only the current line re-renders while the text plays. */
const Row = memo(function Row({ line, book, scripts, t, now, seek }: { line: Line; book: Book; scripts: Script[]; t: number; now: boolean; seek: (i: number) => void }) {
  const text = useMemo(() => scripts.map((s) => line.words.map((w) => show(w.w, book.lang, s))), [line, book, scripts.join()])
  return (
    <button className={`row ${now ? 'now' : t === Infinity ? 'past' : ''}`} data-line={line.i} aria-current={now || undefined} onClick={() => seek(line.i)}>
      {scripts.map((s, si) => (
        <span key={s} className={`${s} ${si ? 'sub' : ''}`} lang={s === 'deva' ? 'sa' : s === 'taml' ? 'ta' : `${book.lang}-Latn`}>
          {text[si].map((w, i) => <span key={i} {...ink(line.times[i], t)}>{w}{' '}</span>)}
        </span>
      ))}
    </button>
  )
}, (a, b) => a.line === b.line && a.t === b.t && a.now === b.now && a.scripts.join() === b.scripts.join())
