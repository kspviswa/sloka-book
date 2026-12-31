import { useEffect, useState } from 'react'
import { Lesson } from './Lesson'
import { Art, ink, Speed, Transport, useKeys, type ModeProps } from './Reader'
import { useSaved } from './settings'
import { hush } from './sound'
import { show } from './translit'
import type { Script, Word } from './types'

/** One sloka at a time, taken apart word by word. */
export function Workbench({ book, player, v, scripts, busy, openVerses, openAbout }: ModeProps) {
  const { rate, control } = Speed()
  const [repeat, setRepeat] = useSaved('repeat', 1), [turn, setTurn] = useSaved('turn', false)
  const [word, setWord] = useState<Word>()
  const verse = player.lines[v.line].verse
  const last = (book.verses[verse.i + 1]?.first ?? book.lines.length) - 1
  const lines = player.lines.slice(verse.first, last + 1)
  // Arriving mid-chant from Recital: begin at the top of the sloka.
  useEffect(() => { player.seek(verse.first) }, [])
  useEffect(() => { player.setOptions({ rate, repeat, turn }) }, [player, rate, repeat, turn])
  useEffect(() => { player.setRange([verse.first, last]) }, [player, verse.first, last])

  const go = (i: number) => { player.pause(); player.seek(book.verses[i].first) }
  const back = verse.i > 0 ? () => go(verse.i - 1) : undefined
  const next = verse.i + 1 < book.verses.length ? () => go(verse.i + 1) : undefined
  const toggle = () => { hush(); player.toggle() }
  useKeys(!busy && !word, toggle, back, next)
  const open = (w: Word) => { player.pause(); setWord(w) }
  const started = v.playing || v.t > 0
  const Text = ({ t }: { t: string }) => <>{scripts.map((s: Script, i) => <span key={s} className={`${s} ${i ? 'sub' : ''}`}>{show(t, book.lang, s)}</span>)}</>

  return (
    <>
      <div className="stage">
        <Art book={book} verse={verse} />
        <div className="desk" key={verse.i}>
          <button className="where" onClick={openVerses}>{verse.section && <span>{verse.section}</span>}<span>Verse {verse.n ?? verse.i + 1} of {book.verses.length}</span></button>
          <div className="leaf">
            {lines.map((l) => (
              <div key={l.i} className={`row ${l.i === v.line && started ? 'now' : ''}`}>
                {scripts.map((s, si) => (
                  <p key={s} className={`${s} ${si ? 'sub' : ''}`}>
                    {l.words.map((w, i) => {
                      const k = started && l.i === v.line && v.phase === 'chant' ? ink(l.times[i], v.t) : { className: 'w inked' }
                      return <span key={i} {...k}>{show(w.w, book.lang, s)}{' '}</span>
                    })}
                  </p>
                ))}
              </div>
            ))}
          </div>
          <p className="turnnote" role="status">{v.phase === 'turn' && v.playing ? 'Your turn: recite the line.' : ''}</p>
          {verse.en && <p className="meaning">{verse.en}</p>}
          {v.error && <p className="err" role="alert">{v.error}</p>}
          <h2>Word by word</h2>
          <ul className="words">
            {lines.flatMap((l) => l.words.map((w, i) => (
              <li key={`${l.i}.${i}`}>
                <button onClick={() => open(w)}>
                  <span className="full"><Text t={w.w} /></span>
                  <span className="gloss">{w.g ?? 'No notes yet'}</span>
                  {w.p && <span className="pieces">{w.p.map(([t, g], j) => <span key={j} className="piece"><span className={scripts[0]}>{show(t, book.lang, scripts[0])}</span><span>{g}</span></span>)}</span>}
                </button>
              </li>
            )))}
          </ul>
        </div>
      </div>
      <footer>
        <Transport playing={v.playing} toggle={toggle} back={back} next={next} unit="verse" />
        <div className="tools">
          {control}
          <label>Each line<select value={repeat} onChange={(e) => setRepeat(+e.target.value)}>{[1, 2, 3, 5].map((r) => <option key={r} value={r}>{r === 1 ? 'once' : `${r} times`}</option>)}</select></label>
          <button aria-pressed={turn} onClick={() => setTurn(!turn)}>Pause for me</button>
          <button onClick={openAbout}>About</button>
        </div>
      </footer>
      {word && <Lesson key={word.w} book={book} word={word} scripts={scripts} onClose={() => { hush(); setWord(undefined) }} />}
    </>
  )
}
