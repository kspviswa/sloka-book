import { estimate, wordMatras } from './metre'
import type { Book, Line, Word } from './types'

/** Lines `from` to `to`, sung `times` times over. */
export interface Loop { from: number; to: number; times: number }
/** What a reader has changed in one book. The book itself is never touched. */
export interface Mine { hidden: number[]; loops: Loop[]; words: Record<number, Said[]> }
/** A word, or what is sung and how the reader writes it. */
export type Said = string | [sung: string, written: string]
export const sungOf = (s: Said) => (typeof s === 'string' ? s : s[0])
export const saidOf = (w: Word): Said => (w.as ? [w.w, w.as] : w.w)
export const written = (w: Word) => w.as ?? w.w

/** Each line is kept with its text, so that a later correction to the book does not move a change onto the wrong line. */
type At = [number, string]
interface Kept { hidden: At[]; loops: [At, At, number][]; words: [At, Said[]][] }

const key = (id: string) => `sloka.mine.${id}`
const textOf = (l: Line) => l.words.map((w) => w.w).join(' ')
export const nothing = (): Mine => ({ hidden: [], loops: [], words: {} })

export function load(book: Book): Mine {
  const m = nothing()
  try {
    const k = JSON.parse(localStorage.getItem(key(book.id)) ?? 'null') as Kept | null
    if (!k) return m
    const texts = book.lines.map(textOf)
    const find = ([i, t]: At) => texts[i] === t ? i : texts.reduce((best, x, j) => (x === t && (best < 0 || Math.abs(j - i) < Math.abs(best - i)) ? j : best), -1)
    m.hidden = k.hidden.map(find).filter((i) => i >= 0)
    m.loops = k.loops.map(([a, b, times]) => ({ from: find(a), to: find(b), times })).filter((l) => l.from >= 0 && l.to >= l.from && l.times > 1)
    for (const [at, words] of k.words) { const i = find(at); if (i >= 0 && words.length) m.words[i] = words }
    return m
  } catch { return nothing() }
}

export function keep(book: Book, m: Mine) {
  const at = (i: number): At => [i, textOf(book.lines[i])]
  const k: Kept = { hidden: m.hidden.map(at), loops: m.loops.map((l) => [at(l.from), at(l.to), l.times]), words: Object.entries(m.words).map(([i, w]) => [at(+i), w]) }
  try { localStorage.setItem(key(book.id), JSON.stringify(k)) } catch { /* storage is off; keep for this visit */ }
}

/** The same sounds with the spaces moved: the recording still fits. */
export const sameSounds = (a: string[], b: string[]) => a.join('').normalize('NFC') === b.join('').normalize('NFC')

/** Each of the reader's words, traced to the book's word it is, or is a piece of. */
function trace(mine: string[], from: Word[]): Word[] {
  const out: Word[] = []
  for (let i = 0; i < mine.length;) {
    const whole = from.find((x) => x.w === mine[i])
    if (whole) { out.push(whole); i++; continue }
    let n = 0, of: Word | undefined
    for (let j = i + 2; j <= mine.length && !of; j++) { of = from.find((x) => sameSounds([x.w], mine.slice(i, j))); n = j - i }
    if (of) { for (const w of mine.slice(i, i + n)) out.push({ w, of }); i += n } else out.push({ w: mine[i++], mine: true })
  }
  return out
}

/** When each word is sung, once the spaces have moved: a word's own time is shared out among its pieces by their length. */
function retime(l: Line, mine: string[], book: Book): [number, number][] {
  const ends = (ws: string[]) => { let n = 0; return ws.map((w) => (n += w.length)) }
  const olds = l.words.map((w) => w.w), a = ends(olds), b = ends(mine), text = olds.join('')
  const cuts = [...new Set([...a, ...b])].sort((x, y) => x - y), size = wordMatras(cuts.map((c, i) => text.slice(cuts[i - 1] ?? 0, c)), book.lang)
  const at = new Map([[0, l.times[0][0]]]), opens = new Map([[0, l.times[0][0]]])
  let k = 0
  a.forEach((end, i) => {
    const [t0, t1] = l.times[i], first = k
    while (k < cuts.length && cuts[k] <= end) k++
    const all = size.slice(first, k).reduce((x, y) => x + y, 0)
    let sum = 0
    opens.set(cuts[first - 1] ?? 0, t0)
    for (let j = first; j < k; j++) { sum += size[j]; const t = t0 + (t1 - t0) * sum / all; at.set(cuts[j], t); if (cuts[j] < end) opens.set(cuts[j], t) }
  })
  return b.map((end, i) => [opens.get(b[i - 1] ?? 0)!, at.get(end)!])
}

/** The book's lines with the reader's own words in place. New sounds have no recording, so that line is timed by its syllables at the speed of the line it replaces. */
export function withWords(book: Book, words: Mine['words'], before: Line[] = book.lines): Line[] {
  return book.lines.map((l, i) => {
    const said = words[i], olds = l.words.map((w) => w.w)
    if (!said) return l
    if (JSON.stringify(before[i]?.words.map(saidOf)) === JSON.stringify(said)) return before[i]
    const mine = said.map(sungOf)
    const line = { ...l, words: trace(mine, l.words).map((w, j): Word => { const s = said[j]; return typeof s === 'string' ? w : { ...w, as: s[1] } }) }
    if (sameSounds(mine, olds)) return { ...line, times: retime(l, mine, book) }
    const e = estimate(mine, book.lang), k = l.dur / estimate(olds, book.lang).dur
    return { ...line, audio: undefined, dur: e.dur * k, times: e.times.map(([a, b]): [number, number] => [a * k, b * k]) }
  })
}

/** The places a word may be cut: before each syllable, or between two consonants that meet. Every piece can be sung. */
export function units(word: string): string[] {
  const parts = word.match(/[क-हळ]़?(?:्|[ा-ौॢॣ]?[ँंःꣳ\u0951\u0952\u1CD0-\u1CFF]*)|[ஂ-ஹ][ா-்]?|[^][ँंःꣳ\u0951\u0952\u1CD0-\u1CFF]*/g) ?? [word]
  const out: string[] = []
  let lead = ''                                       // consonants that open the word belong with its first vowel
  for (const p of parts) {
    if (!out.length && voiceless(lead + p)) lead += p
    else if (/^[ऽ।॥.,-]/.test(p) && out.length) out[out.length - 1] += p
    else { out.push(lead + p); lead = '' }
  }
  if (lead) out.push(lead)
  while (out.length > 1 && voiceless(out[out.length - 1])) { const last = out.pop()!; out[out.length - 1] += last }
  return out
}
/** Has no vowel, so cannot stand alone. */
export const voiceless = (s: string) => /^(?:[क-हळ]़?्|[க-ஹ]்)*$/.test(s)

/** A new repeat takes the place of any it overlaps. */
export const overlapping = (loops: Loop[], from: number, to: number) => loops.filter((l) => l.from <= to && l.to >= from)
