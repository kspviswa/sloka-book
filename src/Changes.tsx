import { useMemo, useState } from 'react'
import { Dialog } from './Dialog'
import { nothing, overlapping, saidOf, sameSounds, sungOf, units, voiceless, written, type Said } from './mine'
import type { Player } from './player'
import { show, toDeva } from './translit'
import type { Book, Script } from './types'

interface Props { book: Book; player: Player; scripts: Script[]; onClose: () => void }
const lineText = (player: Player, i: number, s: Script) => player.lines[i].words.map((w) => show(written(w), player.book.lang, s)).join(' ')
const readable = (w: string, tamil: boolean) => (tamil ? /^[\u0B80-\u0BFF.,]+$/ : /^[\u0900-\u097F\u1CD0-\u1CFF\uA8E0-\uA8FF\u200C\u200D.,-]+$/).test(w)
const linesOf = (from: number, to: number) => (from === to ? `Line ${from + 1}` : `Lines ${from + 1} to ${to + 1}`)

/** Change, add or take out words in one line. */
export function EditLine({ book, player, scripts, line, onClose }: Props & { line: number }) {
  const now = player.lines[line].words, tamil = book.lang === 'ta', own = tamil ? 'taml' : 'deva'
  const [as, setAs] = useState<Script>(tamil ? 'taml' : scripts[0] === 'iast' ? 'iast' : 'deva')
  const [text, setText] = useState(() => lineText(player, line, as))
  // A word left as it was keeps its exact spelling and its meaning.
  const known = [...now, ...book.lines[line].words]
  const read = (t: string): Said[] => t.split(/\s+/).filter(Boolean).map((x) => {
    const w = known.find((w) => written(w) === x || show(written(w), book.lang, 'iast') === x)
    return w ? saidOf(w) : tamil ? x : toDeva(x)
  })
  const said = read(text), words = said.map((x) => (typeof x === 'string' ? x : x[1])), odd = words.filter((w) => !readable(w, tamil))
  const edited = !!player.mine.words[line], ok = words.length > 0 && !odd.length
  const put = (w?: Said[]) => { player.setWords(line, w); onClose() }
  const turn = (s: Script) => { setText(words.map((w) => show(w, book.lang, s)).join(' ')); setAs(s) }
  return (
    <Dialog title={`Edit line ${line + 1}`} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (ok) put(said) }}>
        {!tamil && <div className="choose" role="group" aria-label="Letters to type in">
          {(['deva', 'iast'] as const).map((s) => <button key={s} type="button" aria-pressed={as === s} onClick={() => as !== s && turn(s)}>{s === 'deva' ? 'देवनागरी' : 'English letters'}</button>)}
        </div>}
        <textarea className={as} rows={3} value={text} onChange={(e) => setText(e.target.value)} aria-label="The line, with a space between words" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} />
        <p className="hint">Leave a space between words.</p>
        <div className="preview" aria-live="polite">{[...new Set([own, ...scripts] as Script[])].map((s, i) => <p key={s} className={`${s} ${i ? 'sub' : ''}`}>{words.map((w) => show(w, book.lang, s)).join(' ')}</p>)}</div>
        {odd.length > 0 && <p className="err" role="alert">Not readable as {tamil ? 'Tamil' : 'Sanskrit'}: {odd.join(', ')}</p>}
        {!words.length && <p className="err" role="alert">A line needs at least one word. To leave it out, hide it instead.</p>}
        {book.lines[line].audio && ok && !sameSounds(said.map(sungOf), book.lines[line].words.map((w) => w.w)) && <p className="hint">The chant has no recording of your words, so this line will scroll without a voice.</p>}
        <div className="actions">
          <button className="gold-btn" disabled={!ok}>Save line</button>
          {edited && <button type="button" className="plain" onClick={() => put()}>Put the original back</button>}
        </div>
      </form>
    </Dialog>
  )
}

/** Cut long words into small ones, to read them more easily. */
export function SplitWords({ book, player, scripts, line, onClose }: Props & { line: number }) {
  // Pieces of one long word are shown as that word, already cut.
  const groups = useMemo(() => {
    const out: { units: string[]; cuts: number[] }[] = []
    let last: unknown
    for (const w of player.lines[line].words) {
      const g = w.of && w.of === last ? out[out.length - 1] : undefined
      if (g) { g.cuts.push(g.units.length); g.units.push(...units(w.w)) } else out.push({ units: units(w.w), cuts: [] })
      last = w.of
    }
    return out
  }, [])
  const [cuts, setCuts] = useState(() => groups.map((g) => g.cuts))
  const pieces = (g: number, at: number[]) => [0, ...at].map((a, i) => groups[g].units.slice(a, at[i] ?? undefined).join(''))
  const toggle = (g: number, u: number) => setCuts(cuts.map((c, i) => {
    if (i !== g) return c
    if (c.includes(u)) return c.filter((x) => x !== u)
    // a lone consonant cannot be sung, so a cut beside it moves instead
    const next = [...c, u].sort((a, b) => a - b), k = next.indexOf(u), p = pieces(g, next)
    return next.filter((_, j) => !(j === k - 1 && voiceless(p[k])) && !(j === k + 1 && voiceless(p[k + 1])))
  }))
  const s = scripts[0], tamil = book.lang === 'ta'
  // What the reader writes for a piece, found by the sounds it stands for.
  const [names, setNames] = useState<Record<string, string>>(() => Object.fromEntries(player.lines[line].words.filter((w) => w.as).map((w) => [w.w, show(w.as!, book.lang, s === 'iast' ? 'iast' : 'deva')])))
  const nameOf = (p: string) => { const n = names[p]?.trim(); return n ? (tamil ? n : toDeva(n)) : p }
  const split = groups.flatMap((_, g) => pieces(g, cuts[g]).map((p) => ({ p, cut: cuts[g].length > 0 })))
  const said = split.map(({ p }): Said => { const n = nameOf(p); return n === p ? p : [p, n] }), words = split.map(({ p }) => nameOf(p))
  const odd = words.filter((w) => /\s/.test(w) || !readable(w, tamil)), parts = [...new Set(split.filter((x) => x.cut).map((x) => x.p))]
  /** विष्णोर् stands alone as विष्णोः; the same tap takes the visarga away again. */
  const visarga = (p: string) => { const n = nameOf(p), w = n.endsWith('ः') ? p : n.replace(/[रसशष]्$/, '') + 'ः'; setNames({ ...names, [p]: show(w, book.lang, s === 'iast' ? 'iast' : 'deva') }) }
  return (
    <Dialog title={`Split words in line ${line + 1}`} onClose={onClose}>
      <p className="hint">Tap the letter where a new word should begin. Tap it again to join.</p>
      <div className={`cutter ${s}`}>{groups.map((g, gi) => (
        <div key={gi} className="cutword">{g.units.map((u, i) => i === 0 ? <span key={i}>{show(u, book.lang, s)}</span>
          : <button key={i} type="button" aria-pressed={cuts[gi].includes(i)} aria-label={`New word at ${show(u, book.lang, s)}`} onClick={() => toggle(gi, i)}>{show(u, book.lang, s)}</button>)}</div>
      ))}</div>
      {parts.length > 0 && <div className="parts-as">
        <p className="hint">Write each piece as it stands alone. {book.lines[line].audio ? 'The chant goes on singing them joined.' : ''}</p>
        {parts.map((p) => <div key={p}>
          <input className={s === 'taml' && !tamil ? 'deva' : s} value={names[p] ?? show(p, book.lang, s === 'iast' ? 'iast' : 'deva')} onChange={(e) => setNames({ ...names, [p]: e.target.value })} aria-label={`Written form of ${show(p, book.lang, s)}`} autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} />
          {!tamil && <button type="button" className="deva" aria-pressed={nameOf(p).endsWith('ः')} aria-label="Visarga" onClick={() => visarga(p)}>ः</button>}
        </div>)}
      </div>}
      {odd.length > 0 && <p className="err" role="alert">Each piece must be one word in {tamil ? 'Tamil' : 'Devanagari or English letters'}: {odd.join(', ')}</p>}
      <div className="preview" aria-live="polite">{scripts.map((x, i) => <p key={x} className={`${x} ${i ? 'sub' : ''}`}>{words.map((w) => show(w, book.lang, x)).join(' ')}</p>)}</div>
      <div className="actions">
        <button className="gold-btn" disabled={odd.length > 0} onClick={() => { player.setWords(line, said); onClose() }}>Save split</button>
        {player.mine.words[line] && <button className="plain" onClick={() => { player.setWords(line); onClose() }}>Put the original back</button>}
      </div>
    </Dialog>
  )
}

/** Say how often a line, or a run of lines, is sung before moving on. */
export function RepeatLines({ book, player, scripts, line, onClose }: Props & { line: number }) {
  const old = player.mine.loops.find((l) => line >= l.from && line <= l.to)
  const [from, setFrom] = useState(old?.from ?? line), [to, setTo] = useState(old?.to ?? line), [times, setTimes] = useState(old?.times ?? 3)
  const others = overlapping(player.mine.loops, from, to).filter((l) => l !== old)
  const save = (on: boolean) => {
    const rest = player.mine.loops.filter((l) => l !== old && !(on && others.includes(l)))
    player.change({ loops: on ? [...rest, { from, to, times }].sort((a, b) => a.from - b.from) : rest }); onClose()
  }
  const options = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, k) => a + k).map((i) => <option key={i} value={i}>{i + 1}. {lineText(player, i, scripts[0])}</option>)
  const last = book.lines.length - 1
  return (
    <Dialog title="Repeat lines" onClose={onClose}>
      <form className="fields" onSubmit={(e) => { e.preventDefault(); save(true) }}>
        <label>From<select value={from} onChange={(e) => { const n = +e.target.value; setFrom(n); if (to < n) setTo(n) }}>{options(0, last)}</select></label>
        <label>To<select value={to} onChange={(e) => setTo(+e.target.value)}>{options(from, last)}</select></label>
        <label>Sing<select value={times} onChange={(e) => setTimes(+e.target.value)}>{[...new Set([2, 3, 4, 5, 7, 9, 11, 21, 108, times])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n} times</option>)}</select></label>
        {others.length > 0 && <p className="hint">This takes the place of the repeat on {others.map((l) => linesOf(l.from, l.to).toLowerCase()).join(' and ')}.</p>}
        <div className="actions">
          <button className="gold-btn">Save repeat</button>
          {old && <button type="button" className="plain" onClick={() => save(false)}>Stop repeating</button>}
        </div>
      </form>
    </Dialog>
  )
}

/** Everything the reader has changed in this book, and how to undo it. */
export function MyChanges({ player, scripts, onClose }: Props) {
  const { hidden, loops, words } = player.mine, edits = Object.keys(words).map(Number), s = scripts[0]
  const any = hidden.length + loops.length + edits.length > 0 || player.hasPace
  const Item = ({ i, note, undo, onUndo }: { i: number; note?: string; undo: string; onUndo: () => void }) => (
    <li><span><span className={s}>{lineText(player, i, s)}</span>{note && <span className="hint">{note}</span>}</span><button className="plain" onClick={onUndo}>{undo}</button></li>
  )
  return (
    <Dialog title="My changes" onClose={onClose}>
      <p>Swipe a line sideways, or press the three dots beside it, to hide it, repeat it, split its long words or edit them. Changes are saved in this browser, for this book only.</p>
      {edits.length > 0 && <section className="mine"><h3>Edited lines</h3><ul>{edits.map((i) => <Item key={i} i={i} undo="Undo" onUndo={() => player.setWords(i)} />)}</ul></section>}
      {loops.length > 0 && <section className="mine"><h3>Repeats</h3><ul>{loops.map((l) => <Item key={l.from} i={l.from} note={`${linesOf(l.from, l.to)}, ${l.times} times`} undo="Stop" onUndo={() => player.change({ loops: loops.filter((x) => x !== l) })} />)}</ul></section>}
      {hidden.length > 0 && <section className="mine"><h3>Hidden lines</h3><ul>{[...hidden].sort((a, b) => a - b).map((i) => <Item key={i} i={i} undo="Show" onUndo={() => player.change({ hidden: hidden.filter((x) => x !== i) })} />)}</ul></section>}
      {player.hasPace && <section className="mine"><h3>My pace</h3><ul><li><span className="hint">Tapped while reciting without the chant.</span><button className="plain" onClick={() => player.forgetPace()}>Forget</button></li></ul></section>}
      {any && <div className="actions"><button className="plain" onClick={() => { player.change(nothing()); player.forgetPace() }}>Undo everything</button></div>}
    </Dialog>
  )
}
