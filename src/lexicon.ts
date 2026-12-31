import type { Book, Lang, Word } from './types'
import sa from '../lexicon/sa.json'

/** One of Pāṇini’s rules at work: number, sūtra, the form so far. */
export type Rule = [string, string, string]
interface Entry { g: string; p?: string[]; r?: string; s?: Rule[] }
const LEXICA: Partial<Record<Lang, Record<string, Entry>>> = { sa: sa as unknown as Record<string, Entry> }

/**
 * word: made of smaller pieces. root: a verbal root, the end of the trail.
 * ending / prefix: grammar pieces. base: a plain word that tradition does not split with agreement.
 */
export type Kind = 'word' | 'root' | 'ending' | 'prefix' | 'base' | 'unknown'
export interface Piece { t: string; g?: string }
export interface Analysis extends Piece { kind: Kind; pieces: Piece[]; r?: string; join?: 'sandhi' | 'samasa'; rules?: Rule[] }

const defs = new WeakMap<Book, Map<string, Word>>()
function words(book: Book) {
  let m = defs.get(book)
  if (!m) defs.set(book, m = new Map(book.lines.flatMap((l) => l.words).map((w) => [w.w, w])))
  return m
}

/** What a word or piece means and is made of. The book’s own notes come first, then the shared dictionary. */
export function analyse(book: Book, t: string, g?: string): Analysis {
  const w = words(book).get(t), lex = LEXICA[book.lang] ?? {}, e = lex[t]
  if (w?.p) return { t, g: g ?? w.g, kind: 'word', pieces: w.p.map(([t, g]) => ({ t, g })), r: w.r, join: w.k }
  const kind: Kind = t.startsWith('√') ? 'root' : t.startsWith('-') ? 'ending' : t.endsWith('-') ? 'prefix' : e?.p ? 'word' : e ? 'base' : 'unknown'
  return { t, g: g ?? w?.g ?? e?.g, kind, r: e?.r, rules: e?.s, pieces: (e?.p ?? []).map((t) => ({ t, g: lex[t]?.g })) }
}

/** Every piece a word contains, at any depth. */
export function reach(book: Book, t: string, seen = new Set<string>()): Set<string> {
  if (seen.has(t)) return seen
  seen.add(t)
  for (const p of analyse(book, t).pieces) reach(book, p.t, seen)
  return seen
}

/** Other words in the book grown from the same root. */
export const relatives = (book: Book, root: string, except: string): Word[] =>
  [...words(book).values()].filter((w) => w.w !== except && reach(book, w.w).has(root))
