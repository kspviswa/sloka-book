import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Emblem } from './Emblem'
import { Lesson } from './Lesson'
import { ink, placeOf, Progress, Speed, Transport, useKeys, type ModeProps } from './Reader'
import { written } from './mine'
import { useSaved } from './settings'
import { hush } from './sound'
import { show } from './translit'
import type { Book, Line, Script, Word } from './types'
import { WordPanel } from './WordPanel'

interface Picked { word: Word; own?: string[]; at: string; n: number }

/** The whole text line by line with its meaning. Any word opens, piece by piece, down to its root. */
export function Workbench({ book, player, v, scripts, busy, openVerses, openAbout }: ModeProps) {
  const { rate, control } = Speed(player)
  const [repeat, setRepeat] = useSaved('repeat', 1), [turn, setTurn] = useSaved('turn', false)
  const [picked, setPicked] = useState<Picked>()
  const [practise, setPractise] = useState<{ word: Word; parts: [string, string][] }>()
  const list = useRef<HTMLDivElement>(null)
  const verse = player.lines[v.line].verse
  const lastOf = (i: number) => (book.verses[i + 1]?.first ?? book.lines.length) - 1
  const started = v.playing || v.t > 0

  useEffect(() => { player.setOptions({ rate, repeat, turn, voice: true, tap: false, mine: false }) }, [player, rate, repeat, turn])
  // Arriving mid-chant from Recital: begin at the top of the sloka.
  useEffect(() => { player.seek(verse.first) }, [])
  const mounted = useRef(false)
  useEffect(() => {
    const calm = !mounted.current || matchMedia('(prefers-reduced-motion: reduce)').matches
    list.current?.querySelector(`[data-verse="${verse.i}"]`)?.scrollIntoView({ block: mounted.current ? 'nearest' : 'start', behavior: calm ? 'auto' : 'smooth' })
    mounted.current = true
  }, [verse.i])

  const go = (i: number) => { player.pause(); player.seek(book.verses[i].first) }
  const back = verse.i > 0 ? () => go(verse.i - 1) : undefined
  const next = verse.i + 1 < book.verses.length ? () => go(verse.i + 1) : undefined
  const toggle = () => {
    hush()
    if (v.playing) return player.pause()
    const range: [number, number] = [verse.first, lastOf(verse.i)]
    const finished = v.t >= player.lines[v.line].dur - 0.05
    player.setRange(range)
    if (finished) player.seek(verse.first)
    void player.play()
  }
  const hearLine = useCallback((i: number) => {
    hush(); player.pause(); player.setRange([i, i]); player.seek(i); void player.play()
  }, [player])
  const pick = useCallback((word: Word, at: string) => {
    player.pause()
    const own = word.of && player.lines[+at.split('.')[0]].words.filter((w) => w.of === word.of).map(written)
    setPicked((p) => ({ word: word.of ?? word, own, at, n: (p?.n ?? 0) + 1 }))
  }, [player])
  const close = useCallback(() => {
    hush()
    setPicked((p) => { if (p) document.getElementById(`w${p.at}`)?.focus({ preventScroll: true }); return undefined })
  }, [])
  // On a phone the breakdown covers the lower half, so bring the chosen line above it.
  useEffect(() => { if (picked && matchMedia('(max-width: 52rem)').matches) document.getElementById(`w${picked.at}`)?.closest('.mline')?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }, [picked])
  useKeys(!busy && !practise, toggle, back, next)

  return (
    <>
      <div className={`bench-body ${picked ? 'open' : ''}`}>
        <div className="lines" ref={list}>
          {book.verses.map((x) => (
            <section key={x.i} data-verse={x.i} className={`sloka ${x.i === verse.i ? 'here' : ''}`} aria-label={`Verse ${x.n ?? x.i + 1}`}>
              {(x.i === 0 || book.verses[x.i - 1].section !== x.section) && x.section && <h2>{x.section}</h2>}
              <div className="leaf">
                <span className="num">{x.n ?? x.i + 1}</span>
                {player.lines.slice(x.first, lastOf(x.i) + 1).map((l) => (
                  <MetreLine key={l.i} book={book} line={l} scripts={scripts} pick={pick} hear={hearLine}
                    chosen={picked?.at.startsWith(`${l.i}.`) ? picked.at : undefined}
                    t={started && l.i === v.line && v.phase === 'chant' ? v.t : undefined}
                    turn={v.playing && l.i === v.line && v.phase === 'turn'} />
                ))}
              </div>
            </section>
          ))}
        </div>
        {picked ? (
          <WordPanel key={picked.n} book={book} word={picked.word} own={picked.own} scripts={scripts} onClose={close} onPractise={(word, parts) => setPractise({ word, parts })}
            onWord={(w) => { const is = (x: Word) => x === w || x.of === w, l = player.lines.find((l) => l.words.some(is)); if (l) { player.seek(l.i); pick(w, `${l.i}.${l.words.findIndex(is)}`) } }} />
        ) : (
          <aside className="panel empty"><Emblem petals={book.verses.length} /><p>Tap any word to hear it, see what it means, and open it down to its root.</p></aside>
        )}
      </div>
      <footer>
        <Progress at={(verse.i + 1) / book.verses.length} label={placeOf(book, verse)} />
        {v.error && <p className="err" role="alert">{v.error}</p>}
        <div className="bar">
          <div className="tools left">
            <label>Each line<select value={repeat} onChange={(e) => setRepeat(+e.target.value)}>{[1, 2, 3, 5].map((r) => <option key={r} value={r}>{r === 1 ? 'once' : `${r} times`}</option>)}</select></label>
            <button role="switch" aria-checked={turn} onClick={() => setTurn(!turn)}><span className="track" aria-hidden="true" />Pause for me</button>
          </div>
          <Transport playing={v.playing} toggle={toggle} back={back} next={next} unit="verse" />
          <div className="tools right">
            {control}
            <button onClick={openVerses}>Verses</button>
            <button onClick={openAbout}>About</button>
          </div>
        </div>
      </footer>
      {practise && <Lesson book={book} {...practise} scripts={scripts} onClose={() => { hush(); setPractise(undefined) }} />}
    </>
  )
}

const MetreLine = memo(function MetreLine({ book, line, scripts, t, turn, chosen, pick, hear }: {
  book: Book; line: Line; scripts: Script[]; t?: number; turn: boolean; chosen?: string; pick: (w: Word, at: string) => void; hear: (i: number) => void
}) {
  const text = useMemo(() => line.words.map((w) => scripts.map((s) => show(written(w), book.lang, s))), [line, book, scripts.join()])
  return (
    <div className={`mline ${t !== undefined || turn ? 'now' : ''}`}>
      <div className="mwords">
        {line.words.map((w, i) => {
          const at = `${line.i}.${i}`, k = t === undefined ? { className: 'w inked' } : ink(line.times[i], t)
          return (
            <button key={at} id={`w${at}`} className={`mword ${chosen === at ? 'chosen' : ''}`} aria-pressed={chosen === at} onClick={() => pick(w, at)}>
              {scripts.map((s, si) => <span key={s} className={`${s} ${si ? 'sub' : ''}`} lang={s === 'deva' ? 'sa' : s === 'taml' ? 'ta' : `${book.lang}-Latn`}><span {...k}>{text[i][si]}</span></span>)}
            </button>
          )
        })}
      </div>
      {line.audio && <button className="linehear" onClick={() => hear(line.i)} aria-label={`Hear line ${line.i + 1}`}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 4.5v15l12-7.5z" fill="currentColor" /></svg></button>}
      <p className="en">{turn ? <b>Your turn: recite the line.</b> : line.en}</p>
    </div>
  )
}, (a, b) => a.line === b.line && a.t === b.t && a.turn === b.turn && a.chosen === b.chosen && a.scripts.join() === b.scripts.join())
