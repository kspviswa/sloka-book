import { useEffect, useRef, useState } from 'react'
import { analyse, relatives, type Piece } from './lexicon'
import { canSay, hush, say } from './sound'
import { show } from './translit'
import type { Book, Script, Word } from './types'

const KIND = {
  root: 'This is the root. It does not split any further.',
  ending: 'A grammatical ending. It has no meaning on its own, only with the word it joins.',
  prefix: 'A prefix. It colours the meaning of the word that follows.',
  base: 'This is a base word. There is no agreed way to split it further.',
  unknown: 'There are no notes for this word yet.',
}

/** Follow one word down, piece by piece, to its root. */
export function WordPanel({ book, word, scripts, onClose, onWord, onPractise }: {
  book: Book; word: Word; scripts: Script[]; onClose: () => void; onWord: (w: Word) => void; onPractise: () => void
}) {
  const [trail, setTrail] = useState<Piece[]>([{ t: word.w, g: word.g }])
  const [open, setOpen] = useState(false)
  const [err, setErr] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const head = useRef<HTMLHeadingElement>(null)
  const here = trail[trail.length - 1], a = analyse(book, here.t, here.g)
  const text = (t: string, s: Script) => show(t, book.lang, s)

  const speak = async (t: string) => {
    if (!canSay(book, t)) return
    setErr(false); setSpeaking(true)
    try { await say(book, t) } catch { setErr(true) } finally { setSpeaking(false) }
  }
  const go = (next: Piece[]) => { setTrail(next); setOpen(next.length < trail.length); void speak(next[next.length - 1].t) }
  useEffect(() => { void speak(word.w); return hush }, [])
  useEffect(() => { head.current?.focus({ preventScroll: true }) }, [trail])
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) onClose() }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [onClose])

  const kin = a.kind === 'root' ? relatives(book, here.t, word.w).slice(0, 8) : []
  return (
    <aside className="panel" aria-label="Word breakdown">
      <div className="paneltop">
        <nav className="crumbs" aria-label="Word trail"><ol>
          {trail.map((p, i) => (
            <li key={i}>{i < trail.length - 1
              ? <button className={scripts[0]} onClick={() => go(trail.slice(0, i + 1))}>{text(p.t, scripts[0])}</button>
              : <span className={scripts[0]} aria-current="step">{text(p.t, scripts[0])}</span>}</li>
          ))}
        </ol></nav>
        <button className="plain" onClick={() => { hush(); onClose() }}>Close</button>
      </div>

      <div className="focus" key={trail.length + here.t}>
        <h2 ref={head} tabIndex={-1}>{scripts.map((s, i) => <span key={s} className={`${s} ${i ? 'sub' : ''}`}>{text(here.t, s)}</span>)}</h2>
        {canSay(book, here.t) && (
          <button className={`hear ${speaking ? 'on' : ''}`} onClick={() => void speak(here.t)}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4.5v-15L8 9z" /><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M16.2 8.8a4.5 4.5 0 0 1 0 6.4M18.9 6a8.4 8.4 0 0 1 0 12" /></svg>
            Hear it
          </button>
        )}
        <p className="sense">{a.g ?? 'Meaning not added yet'}</p>
      </div>
      {err && <p className="err" role="alert">The word audio could not be loaded. Check your connection and try again.</p>}

      {a.kind === 'word' ? (open ? <>
        <ul className="branches">
          {a.pieces.map((p, i) => {
            const k = analyse(book, p.t, p.g)
            return <li key={i}><button className={k.kind} onClick={() => go([...trail, p])}>
              <span className={scripts[0]}>{text(p.t, scripts[0])}</span>
              {scripts[1] && <span className={`${scripts[1]} sub`}>{text(p.t, scripts[1])}</span>}
              <span className="g">{k.g}</span>
              <span className="tag">{k.kind === 'word' ? 'Opens further' : k.kind === 'root' ? 'Root' : k.kind === 'ending' ? 'Ending' : k.kind === 'prefix' ? 'Prefix' : 'Base word'}</span>
            </button></li>
          })}
        </ul>
        {a.r && <p className="rule">{a.join && <b>{a.join === 'samasa' ? 'Samasa. ' : 'Sandhi. '}</b>}{a.r}</p>}
        {a.rules ? (
          <details className="rules" key={here.t}>
            <summary>See Pāṇini’s rules build {text(here.t, scripts[0])}</summary>
            <ol>{a.rules.map(([n, sutra, form], i) => <li key={i}>
              <span className={scripts[0]}>{form.split(' + ').map((f) => text(f, scripts[0])).join(' + ')}</span>
              <span className="sutra">{n} <span className={scripts[0]}>{text(sutra, scripts[0])}</span></span>
            </li>)}</ol>
          </details>
        ) : !a.join && <p className="hint">This step is a traditional explanation, not checked against Pāṇini’s rules.</p>}
        {trail.length === 1 && word.p && <button className="plain" onClick={() => { hush(); onPractise() }}>Practise putting it back together</button>}
      </> : <button className="leafbtn" onClick={() => setOpen(true)}>Break it down</button>) : <>
        <p className={`end ${a.kind}`}>{KIND[a.kind]}</p>
        {a.r && <p className="rule">{a.r}</p>}
      </>}

      {kin.length > 0 && <div className="kin">
        <h3>From the same root in this text</h3>
        <ul>{kin.map((w) => <li key={w.w}><button onClick={() => onWord(w)}><span className={scripts[0]}>{text(w.w, scripts[0])}</span><span>{w.g}</span></button></li>)}</ul>
      </div>}
    </aside>
  )
}
