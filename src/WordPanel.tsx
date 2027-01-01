import { useEffect, useRef, useState, type ReactNode } from 'react'
import { brief, entryFor, flat, keyOf, kindOf, lexicon, members, opens, plain, relatives, type Join, type Lexicon, type Rule } from './lexicon'
import { canSay, hush, loadVoices, say } from './sound'
import { Sung } from './Sung'
import { show } from './translit'
import type { Book, Script, Word } from './types'

const LEAF = {
  root: 'This is the root. It does not split any further.',
  ending: 'An ending. It has no meaning alone, only with what it joins.',
  prefix: 'A prefix. It colours the meaning of what follows.',
  word: 'The grammar gives no way to open this further.',
}
const SpeakerIcon = () => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4.5v-15L8 9z" /><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M16.2 8.8a4.5 4.5 0 0 1 0 6.4M18.9 6a8.4 8.4 0 0 1 0 12" /></svg>

/** Follow one word down to its roots. Every reading the rules allow is offered; the reader decides which one fits. */
export function WordPanel({ book, word, own, scripts, onClose, onWord, onPractise }: {
  book: Book; word: Word; /** the pieces the reader has split it into */ own?: string[]; scripts: Script[]; onClose: () => void; onWord: (w: Word) => void; onPractise: (w: Word, parts: [string, string][]) => void
}) {
  const [trail, setTrail] = useState([keyOf(word.w)])
  const [open, setOpen] = useState(false)
  const [lex, setLex] = useState<Lexicon | null>(), [err, setErr] = useState(''), [speaking, setSpeaking] = useState(false)
  const head = useRef<HTMLHeadingElement>(null)
  const here = trail[trail.length - 1], top = trail.length === 1, e = lex?.words[here], kind = kindOf(here)
  const text = (k: string, s: Script = scripts[0]) => show(plain(k), book.lang, s)
  const spoken = top ? word.w : here

  const speak = async (k: string) => {
    if (!book.voices) return
    setErr(''); setSpeaking(true)
    try { await say(book, k) } catch { setErr('The word audio could not be loaded. Check your connection and try again.') } finally { setSpeaking(false) }
  }
  const go = (next: string[]) => { setTrail(next); setOpen(true); void speak(next.length === 1 ? word.w : next[next.length - 1]) }
  useEffect(() => { void speak(word.w); return hush }, [])
  const load = () => {
    const p = lexicon(book)
    if (!p) return setLex(null)
    Promise.all([p, loadVoices(book).catch(() => {})]).then(([x]) => setLex(x), () => setErr('The word breakdowns could not be loaded. Check your connection, close this word and tap it again.'))
  }
  useEffect(load, [book])
  useEffect(() => { head.current?.focus({ preventScroll: true }); head.current?.closest('.panel')?.scrollTo(0, 0) }, [trail])
  useEffect(() => {
    const f = (ev: KeyboardEvent) => { if (ev.key === 'Escape' && !document.querySelector('dialog[open]')) onClose() }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [onClose])

  const piece = (k: string, i: number) => {
    const x = lex!.words[k], kd = kindOf(k), loop = trail.includes(k)
    const body = <>
      <span className={scripts[0]}>{text(k)}</span>
      {scripts[1] && <span className={`${scripts[1]} sub`}>{text(k, scripts[1])}</span>}
      <span className="g">{brief(x?.g ?? lex!.also?.[k]) ?? 'Not in the dictionary'}</span>
    </>
    return x && (kd === 'word' || kd === 'root') ? <button key={i} className={`piece ${kd}`} disabled={loop} onClick={() => go([...trail, k])}>{body}</button> : <span key={i} className={`piece ${kd}`}>{body}</span>
  }
  const join = (j: Join) => j ? <p className="join">{text(j[0])} + {text(j[1])} becomes {text(j[2])}{j[3] ? ` (rule ${j[3]})` : ''}</p> : <p className="join">Joined with no change of sound</p>

  const mine = top && lex && own?.length && !(e?.m?.length === own.length && e.m.every((k, i) => entryFor(lex, own[i]) === entryFor(lex, plain(k)))) ? own.map((w) => entryFor(lex, w)) : undefined
  const found = lex ? members(lex, here) : [], joined = mine ?? (e?.m || found.length > 2 ? found : undefined)
  const practise = (ks: string[]) => <button className="plain small" onClick={() => { hush(); onPractise(word, ks.map((k) => [plain(k), brief(lex!.words[k]?.g ?? lex!.also?.[k]) ?? ''])) }}>Practise this split</button>
  const membersPart = () => joined && <Group title={mine ? 'Its words, as you split it' : e?.m ? `${joined.length} words joined` : `Possibly ${joined.length} words joined`} note={mine ? 'Tap a word to open it further.' : e?.m ? (e.by?.startsWith('Digital Corpus') ? 'This split is from the Digital Corpus of Sanskrit by Oliver Hellwig.' : 'This split was prepared for this app. A Sanskrit scholar has not checked it yet.') : 'A computer’s guess from the sandhi rules, not yet checked. If it is wrong, you can edit the line in Recital.'}>
    <li className={mine || e?.m ? 'likely' : undefined}><div className="pieces many">{joined.map(piece)}</div>{top && (mine || e?.m) && practise(joined)}</li>
  </Group>
  const ruled = lex?.read && (joined || e?.forms?.length || e?.roots?.length || e?.short)          // people have read it, so other cuts are only a curiosity
  const cutsPart = () => ruled ? !!e?.cuts?.length && <details className="fold others"><summary>Other cuts the sandhi rules allow</summary>
    <p className="hint">The rules look only at sound, so most of these do not fit the meaning.</p>
    <ul>{e.cuts.map(([a, b, j], i) => <li key={i}><div className="pieces plus">{[a, b].map(piece)}</div>{join(j)}</li>)}</ul>
  </details> : <>
          {!!e!.cuts?.length && <Group title={joined ? 'Cut in two, with the rule that joins them' : e!.cuts.length === 1 ? 'It splits one way' : `It can split ${e!.cuts.length} ways`} note={e!.cuts.length > 1 ? 'The sandhi rules allow all of these, but only one is right here. Nobody has checked which.' : undefined}>
            {e!.cuts.map(([a, b, j], i) => <li key={i}>
              <div className="pieces plus">{[a, b].map(piece)}</div>{join(j)}
              {top && practise([...flat(lex!, a), ...flat(lex!, b)])}
            </li>)}
          </Group>}
  </>
  const sourcePart = () => <>
          {!!e!.forms?.length && <Group title={e!.forms.length === 1 ? 'As one word, it comes from' : `As one word, it can come from ${e!.forms.length} sources`}>
            {e!.forms.map((f, i) => <li key={i}><div className="pieces plus">{f.p.map(piece)}</div><Uses list={f.as ?? []} /><Rules steps={f.s} lex={lex!} text={text} script={scripts[0]} /></li>)}
          </Group>}
          {!!e!.roots?.length && <Group title={e!.roots.length === 1 ? 'It grows from' : `It can grow from ${e!.roots.length} root and ending pairs`}>
            {e!.roots.map((f, i) => <li key={i}><div className="pieces plus">{f.p.map(piece)}</div><Rules steps={f.s} lex={lex!} text={text} script={scripts[0]} /></li>)}
          </Group>}
  </>
  const senses = (e?.g ?? '').split(' / ').filter(Boolean)
  const kin = lex && kind === 'root' ? relatives(book, lex, here, word.w).slice(0, 8) : []
  return (
    <aside className="panel" aria-label="Word breakdown">
      <div className="paneltop">
        <nav className="crumbs" aria-label="Word trail"><ol>
          {trail.map((k, i) => <li key={i}>{i < trail.length - 1
            ? <button className={scripts[0]} onClick={() => go(trail.slice(0, i + 1))}>{text(k)}</button>
            : <span className={scripts[0]} aria-current="step">{text(k)}</span>}</li>)}
        </ol></nav>
        <button className="round" aria-label="Close" onClick={() => { hush(); onClose() }}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button>
      </div>

      <div className="focus" key={trail.join()}>
        <div className="say">
          <h2 ref={head} tabIndex={-1}>{scripts.map((s, i) => <span key={s} className={`${s} ${i ? 'sub' : ''}`}><Sung text={top ? word.w : plain(here)} lang={book.lang} script={s} /></span>)}</h2>
          {canSay(book, spoken) && <button className={`round gold ${speaking ? 'on' : ''}`} onClick={() => void speak(spoken)} aria-label="Hear it"><SpeakerIcon /></button>}
        </div>
        {top && word.g && <p className="sense">{word.g}</p>}
        {!(top && word.g) && !(top && word.mine && !e) && <Senses list={senses} />}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      {lex === null && <p className="hint">This book has no word breakdowns yet. They are prepared on a computer and come with the book.</p>}

      {lex && (top && word.mine && !e ? <p className="end">You added this word, so the book has no meaning or breakdown for it.</p> : !opens(e) && !mine ? <p className={`end ${kind}`}>{LEAF[kind]}</p>
        : !open ? <button className="gold-btn" onClick={() => setOpen(true)}>Break it down</button>
        : <>
          {membersPart()}
          {e?.short && <Group title="It stands in for">
            <li><div className="pieces or">{e!.short[0].map(piece)}</div><p className="join">Rule {e!.short[1]}, <span className={scripts[0]}>{text(lex.sutras[e!.short[1]] ?? '')}</span></p></li>
          </Group>}
          {e && (!ruled && (e.likely === 'cut' || joined) ? <>{cutsPart()}{sourcePart()}</> : <>{sourcePart()}{cutsPart()}</>)}
        </>)}
      {kin.length > 0 && <div className="kin">
        <h3>From the same root in this text</h3>
        <ul>{kin.map((w) => <li key={w.w}><button onClick={() => onWord(w)}><span className={scripts[0]}>{text(w.w)}</span><span>{w.g}</span></button></li>)}</ul>
      </div>}
    </aside>
  )
}

function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const [all, setAll] = useState(false)
  const items = Array.isArray(children) ? children.flat() : [children], few = 4
  return (
    <section className="ways">
      <h3>{title}</h3>{note && <p className="hint">{note}</p>}
      <ul>{all ? items : items.slice(0, few)}</ul>
      {!all && items.length > few && <button className="plain" onClick={() => setAll(true)}>Show {items.length - few} more</button>}
    </section>
  )
}

/** Dictionary senses. One spelling often covers several unrelated words, so each keeps its own line. */
function Senses({ list }: { list: string[] }) {
  const [all, setAll] = useState(false)
  const long = list.some((x) => x.split('; ').length > 5)
  if (!list.length) return <p className="sense quiet">Not in the dictionary</p>
  return <div className="senses">{list.map((x, i) => <p key={i} className="sense">{all ? x : x.split('; ').slice(0, 5).join('; ')}</p>)}
    {long && !all && <button className="plain small" onClick={() => setAll(true)}>All meanings</button>}</div>
}

function Uses({ list }: { list: string[] }) {
  return <details className="fold"><summary>{list[0]}{list.length > 1 ? `, or ${list.length - 1} other ${list.length === 2 ? 'use' : 'uses'}` : ''}</summary>{list.length > 1 && <ul className="uses">{list.slice(1).map((x) => <li key={x}>{x}</li>)}</ul>}</details>
}

function Rules({ steps, lex, text, script }: { steps?: Rule[] | null; lex: Lexicon; text: (k: string) => string; script: Script }) {
  if (!steps?.length) return null
  return (
    <details className="fold rules"><summary>Pāṇini’s rules, step by step</summary>
      <ol>{steps.map(([n, form], i) => <li key={i}>
        <span className={script}>{form.split(' + ').map((f) => text(f)).join(' + ')}</span>
        <span className="sutra">{n.split('.').length > 3 ? `Vārttika ${n}` : n} <span className={script}>{text(lex.sutras[n] ?? '')}</span></span></li>)}</ol>
    </details>
  )
}

