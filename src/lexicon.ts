import { unaccented } from './translit'
import type { Book, Word } from './types'

/** One of Pāṇini’s rules at work: its number, and the form so far. */
export type Rule = [string, string]
/** What happens where two pieces meet: sound + sound → result, and the rule number when there is a single one. */
export type Join = [string, string, string, string?] | null
export interface Way { p: string[]; as?: string[]; s?: Rule[] | null }
export interface Entry {
  /** meanings: `;` between senses, ` / ` between unrelated words spelled alike */ g?: string
  /** stands in for these fuller forms, by this rule */ short?: [string[], string]
  /** stems or roots this form can come from */ forms?: Way[]
  /** roots and endings this stem can be made from */ roots?: Way[]
  /** every way to cut it in two */ cuts?: [string, string, Join][]
  /** its member words, as read by people (books/<id>/samasa.txt) */ m?: string[]
  /** whose reading that is */ by?: string
  /** which reading to suggest: the first cut, or one whole word */ likely?: 'cut' | 'one'
}
export interface Lexicon { words: Record<string, Entry>; sutras: Record<string, string>; /** people have read this book’s long words, so one without members is a single word */ read?: boolean; /** meanings of members that have no entry */ also?: Record<string, string> }
export type Kind = 'root' | 'ending' | 'prefix' | 'word'

const files = new Map<string, Promise<Lexicon>>()
/** The breakdowns are made ahead of time by tools/lexicon.py, one file per book, and fetched on first use. */
export function lexicon(book: Book): Promise<Lexicon> | undefined {
  if (!book.words) return
  let p = files.get(book.words)
  if (!p) {
    p = fetch(book.words).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Lexicon> })
    p.catch(() => files.delete(book.words!))
    files.set(book.words, p)
  }
  return p
}

/** Keys: `word`, `=stem`, `~unfinished stem`, `√root`, `-ending`, `prefix-`. */
export const kindOf = (key: string): Kind => (key[0] === '√' ? 'root' : key[0] === '-' ? 'ending' : key.endsWith('-') ? 'prefix' : 'word')
export const plain = (key: string) => key.replace(/^[=~]/, '')
const NASALS: [RegExp, string][] = [[/ं(?=[क-घ])/g, 'ङ्'], [/ं(?=[च-झ])/g, 'ञ्'], [/ं(?=[ट-ढ])/g, 'ण्'], [/ं(?=[त-ध])/g, 'न्'], [/ं(?=[प-भ])/g, 'म्']]
/** The spelling tools/lexicon.py files a word under. */
export const keyOf = (word: string) => NASALS.reduce((w, [dot, n]) => w.replace(dot, n), unaccented(word).replaceAll('ॐ', 'ओम्').replaceAll('ꣳ', 'ं').replace(/[।॥,.\d]/g, '').replace(/([ाआ])ऽ+/g, '$1').replace(/ं$/, 'म्'))
export const opens = (e?: Entry) => !!e && !!(e.short || e.forms?.length || e.roots?.length || e.cuts?.length)

/** The first senses of an entry, for a small card. */
export const brief = (g?: string) => g?.split(' / ').map((x) => x.split('; ').slice(0, 2).join('; ')).slice(0, 2).join(' / ')

/** The pieces of one cut, each half cut again by its own first way while it is not yet a word of its own. */
export function flat(lex: Lexicon, key: string, depth = 0): string[] {
  const e = lex.words[key]
  if (depth > 8 || !e?.cuts?.length || e.forms?.length || e.roots?.length || e.short || key[0] === '=') return [key]
  return e.cuts[0].slice(0, 2).flatMap((k) => flat(lex, k as string, depth + 1))
}

/** The member words of a long word, the samasta-pada opened out in one step: as people read it, or else the rules’ best guess. */
export function members(lex: Lexicon, key: string): string[] {
  if (lex.read || lex.words[key]?.m) return lex.words[key]?.m ?? []
  const e = lex.words[key], cut = e?.likely === 'cut' || (!e?.forms?.length && !e?.roots?.length && !e?.short) ? e?.cuts?.[0] : undefined
  return cut ? cut.slice(0, 2).flatMap((k) => flat(lex, k as string)) : []
}
/** The entry for a piece the reader has written, whether it stands there as a word, a stem or an unfinished stem. */
export const entryFor = (lex: Lexicon, w: string) => ['', '=', '~'].map((x) => x + keyOf(w)).concat('=' + keyOf(w).replace(/ः$/, 'स्')).find((k) => lex.words[k]) ?? keyOf(w)

/** Roots a word can reach by its first-listed readings. */
export function rootsOf(lex: Lexicon, key: string, seen = new Set<string>()): Set<string> {
  if (seen.has(key)) return seen
  seen.add(key)
  const e = lex.words[key]
  if (!e || kindOf(key) !== 'word') return seen
  const next = [...(e.short?.[0] ?? []), ...(e.forms?.[0]?.p ?? []), ...(e.roots?.[0]?.p ?? []), ...(e.forms || e.roots ? [] : (e.cuts?.[0]?.slice(0, 2) as string[] ?? []))]
  next.forEach((k) => rootsOf(lex, k, seen))
  return seen
}
export const relatives = (book: Book, lex: Lexicon, root: string, except: string): Word[] =>
  [...new Map(book.lines.flatMap((l) => l.words).map((w) => [w.w, w])).values()].filter((w) => w.w !== except && rootsOf(lex, keyOf(w.w)).has(root))
