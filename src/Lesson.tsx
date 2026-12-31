import { useEffect, useMemo, useRef, useState } from 'react'
import { Dialog } from './Dialog'
import { canSay, hush, say } from './sound'
import { show } from './translit'
import type { Book, Script, Word } from './types'

type Step = 'hear' | 'split' | 'build' | 'order' | 'done'
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

function shuffled(n: number): number[] {
  const a = [...Array(n).keys()]
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a.every((x, i) => x === i) ? a.reverse() : a
}

/** Take a word apart, say each piece, put it back together. */
export function Lesson({ book, word, scripts, onClose }: { book: Book; word: Word; scripts: Script[]; onClose: () => void }) {
  const parts = word.p ?? []
  const [step, setStep] = useState<Step>('hear')
  const [lit, setLit] = useState(-1)
  const [err, setErr] = useState('')
  const [chosen, setChosen] = useState<number[]>([])
  const [wrong, setWrong] = useState(-1)
  const order = useMemo(() => shuffled(parts.length), [parts.length])
  const run = useRef(0)
  const voice = canSay(book, word.w)
  const stages = parts.length ? [parts[0][0], ...(word.b ?? []), word.w] : [word.w]

  useEffect(() => () => { run.current++; hush() }, [])
  const speak = async (items: [string, number][], gap = 0) => {
    const my = ++run.current
    setErr('')
    try {
      for (const [text, i] of items) {
        setLit(i)
        const t0 = performance.now()
        await say(book, text)
        if (my !== run.current) return
        // leave room to repeat the piece aloud
        if (gap) await wait(Math.max(700, (performance.now() - t0) * gap))
        if (my !== run.current) return
      }
      setLit(-1)
    } catch { if (my === run.current) { setLit(-1); setErr('The word audio could not be loaded. Check your connection and try again.') } }
  }
  const go = (s: Step) => {
    run.current++; hush(); setLit(-1); setStep(s)
    if (!voice) return
    if (s === 'split') void speak(parts.map(([t], i) => [t, i]), 1.2)
    if (s === 'build') void speak(stages.map((t, i) => [t, i]), 1.2)
  }
  const pick = (i: number) => {
    if (parts[i][0] !== parts[chosen.length][0]) { setWrong(i); setTimeout(() => setWrong(-1), 500); return }
    const n = [...chosen, i]
    setChosen(n)
    if (voice) void speak([[parts[i][0], -1]])
    if (n.length === parts.length) setTimeout(() => { setStep('done'); if (voice) void speak([[word.w, -1]]) }, voice ? 1100 : 400)
  }
  const Text = ({ t, all }: { t: string; all?: boolean }) => <>{(all ? scripts : scripts.slice(0, 2)).map((s, i) => <span key={s} className={`${s} ${i ? 'sub' : ''}`}>{show(t, book.lang, s)}</span>)}</>

  return (
    <Dialog title={word.g ?? 'This word'} onClose={onClose} wide>
      <div className="lesson">
        {(step === 'hear' || step === 'done') && (
          <button className="whole" onClick={() => void speak([[word.w, 0]])} disabled={!voice} aria-label={`Hear ${show(word.w, book.lang, 'iast')}`}><Text t={word.w} all /></button>
        )}
        {step === 'hear' && !parts.length && <p>{word.g ? 'This word stands on its own, with nothing to split.' : 'There are no notes for this word yet.'}</p>}
        {step === 'done' && <p role="status">You put it back together. {word.r}</p>}

        {step === 'split' && (
          <ul className="parts">{parts.map(([t, g], i) => (
            <li key={i}><button className={lit === i ? 'lit' : ''} onClick={() => void speak([[t, i]])} disabled={!voice}><Text t={t} /><span className="g">{g}</span></button></li>
          ))}</ul>
        )}
        {step === 'build' && <>
          <ol className="stages">{stages.map((t, i) => (
            <li key={i}><button className={lit === i ? 'lit' : ''} onClick={() => void speak([[t, i]])} disabled={!voice}><Text t={t} /></button></li>
          ))}</ol>
          {word.r && <p className="rule">{word.k === 'samasa' ? 'Samasa' : 'Sandhi'}: {word.r}</p>}
        </>}
        {step === 'order' && <>
          <p>Tap the pieces in order to rebuild “{word.g}”.</p>
          <div className="slots">{parts.map((_, i) => <span key={i} className={chosen[i] !== undefined ? 'full' : ''}>{chosen[i] !== undefined && <Text t={parts[chosen[i]][0]} />}</span>)}</div>
          <div className="choices">{order.map((i) => (
            <button key={i} className={wrong === i ? 'wrong' : ''} disabled={chosen.includes(i)} onClick={() => pick(i)}><Text t={parts[i][0]} /><span className="g">{parts[i][1]}</span></button>
          ))}</div>
          <p role="status" className="hint">{wrong >= 0 ? 'Not that one yet.' : ''}</p>
        </>}

        {err && <p className="err" role="alert">{err}</p>}
        {voice && (step === 'split' || step === 'build') && <p className="hint">Repeat each one aloud in the pause.</p>}
        {!voice && <p className="hint">This word has no audio.</p>}
        <div className="actions">
          {step === 'hear' && voice && <button className="plain" onClick={() => void speak([[word.w, 0]])}>Hear it</button>}
          {step === 'hear' && parts.length > 0 && <button className="leafbtn" onClick={() => go('split')}>Break it apart</button>}
          {step === 'split' && <><button className="leafbtn" onClick={() => go('build')}>Build it back up</button>{voice && <button className="plain" onClick={() => go('split')}>Play again</button>}</>}
          {step === 'build' && <><button className="leafbtn" onClick={() => { setChosen([]); go('order') }}>Try it myself</button>{voice && <button className="plain" onClick={() => go('build')}>Play again</button>}</>}
          {(step === 'done' || (step === 'hear' && !parts.length)) && <button className="leafbtn" onClick={onClose}>Back to the verse</button>}
        </div>
      </div>
    </Dialog>
  )
}
