import type { Book, Lang, Line, RawBook, RawWord, Timings, Verse, Word } from './types'
import { estimate } from './metre'

// Every folder in /books becomes a book, except those whose name starts with _ (the template).
// Adding or deleting a folder is all it takes.
const raws = import.meta.glob<RawBook>(['/books/*/book.json', '!/books/_*/**'], { eager: true, import: 'default' })
const timings = import.meta.glob<Timings>('/books/*/timings.json', { eager: true, import: 'default' })
const wordFiles = import.meta.glob<string>('/books/*/words.json', { eager: true, query: '?url', import: 'default' })
const voiceFiles = import.meta.glob<string>('/books/*/voices.json', { eager: true, query: '?url', import: 'default' })

// Sounds are streamed one small file at a time from VITE_AUDIO (see .env.production), laid out as <book id>/<file>.
// Without that setting they come from books/<id>/audio, and a book whose audio has not been made is silent.
declare const __LOCAL_AUDIO__: string[]
const remote = import.meta.env.VITE_AUDIO?.replace(/\/+$/, '')
const soundOf = (id: string) => remote ? (f: string) => `${remote}/${id}/${f}`
  : __LOCAL_AUDIO__.includes(id) ? (f: string) => `${import.meta.env.BASE_URL}books/${id}/audio/${f}` : undefined

const shared = import.meta.glob<string>('/art/**/*.{jpg,jpeg,png,webp,avif,svg}', { eager: true, query: '?url', import: 'default' })
const own = import.meta.glob<string>('/books/*/art/**/*.{jpg,jpeg,png,webp,avif,svg}', { eager: true, query: '?url', import: 'default' })

const stem = (p: string) => p.replace(/\.\w+$/, '')
const images = new Map<string, string>()
for (const [p, url] of Object.entries(shared)) images.set(stem(p).replace(/^\/art\//, ''), url)
for (const [p, url] of Object.entries(own)) images.set(stem(p).replace(/^\/books\/([^/]+)\/art\//, '$1:'), url)

/** First image that exists for the tags, most specific first. `lakshmi/garuda` also tries `lakshmi`. */
export function findArt(bookId: string, tags: string[], has: Map<string, string> = images): string | undefined {
  for (const tag of tags) {
    const seg = tag.split('/')
    for (let n = seg.length; n > 0; n--) {
      const key = seg.slice(0, n).join('/')
      const hit = has.get(`${bookId}:${key}`) ?? has.get(key)
      if (hit) return hit
    }
  }
}

export function build(raw: RawBook, t?: Timings, url: (f: string) => string | undefined = () => undefined, custom = false, words?: string, voices?: string): Book {
  const defs = new Map<string, Word>()
  const resolve = (r: RawWord): Word => {
    if (r.ref) {
      const d = defs.get(r.ref)
      if (!d) throw new Error(`${raw.id}: "${r.ref}" is used before it is defined`)
      return d
    }
    if (!r.w) throw new Error(`${raw.id}: a word has no text`)
    const w = r as Word
    defs.set(w.w, w)
    return w
  }
  const lines: Line[] = [], verses: Verse[] = []
  for (const s of raw.sections) for (const v of s.verses) {
    const verse: Verse = {
      i: verses.length, n: v.n, section: s.title ?? '', first: lines.length,
      art: [v.n && `verse-${v.n}`, v.art, s.art, raw.art].filter((x): x is string => !!x),
    }
    verses.push(verse)
    for (const [li, l] of v.lines.entries()) {
      const words = l.map(resolve), i = lines.length, tl = t?.lines[i]
      const ok = tl && tl.w.length === words.length
      const est = ok ? { dur: tl.d, times: tl.w } : estimate(words.map((w) => w.w), raw.lang)
      lines.push({ i, words, verse, ...est, audio: ok ? url(tl.f) : undefined, en: v.en?.[li] })
    }
  }
  return {
    id: raw.id, order: raw.order ?? 1000, lang: raw.lang, title: raw.title, name: raw.name, about: raw.about, metre: raw.metre && [...new Set([raw.metre, ...raw.sections.flatMap((s) => s.verses.flatMap((v) => v.metre ?? []))].filter((m) => m && m !== 'gadya'))].join(', '),
    sources: raw.sources ?? [], vedic: !!raw.vedic, art: raw.art ? [raw.art] : [], custom, lines, verses,
    tonic: t?.tonic, words, voices: voices ? { url: voices, file: url } : undefined,
  }
}

const builtIn = Object.entries(raws).map(([p, raw]) => {
  const dir = p.replace(/book\.json$/, '')
  const sound = soundOf(dir.split('/')[2])
  return build(raw, timings[`${dir}timings.json`], sound, false, wordFiles[`${dir}words.json`], sound ? voiceFiles[`${dir}voices.json`] : undefined)
})

// ---- books kept in this browser ----
const KEY = 'sloka.books', HIDDEN = 'sloka.hidden'
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') ?? d } catch { return d } }
const customRaw = () => read<RawBook[]>(KEY, [])
export const hiddenIds = () => read<string[]>(HIDDEN, [])

export function library(): Book[] {
  const hidden = hiddenIds()
  const mine = customRaw().flatMap((r) => { try { return [build(r, undefined, undefined, true)] } catch { return [] } })
  return [...builtIn.filter((b) => !hidden.includes(b.id)), ...mine].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
}
export const saveBook = (raw: RawBook) => localStorage.setItem(KEY, JSON.stringify([...customRaw().filter((b) => b.id !== raw.id), raw]))
export function removeBook(b: Book) {
  if (b.custom) localStorage.setItem(KEY, JSON.stringify(customRaw().filter((r) => r.id !== b.id)))
  else localStorage.setItem(HIDDEN, JSON.stringify([...hiddenIds(), b.id]))
}
export const restoreBuiltIn = () => localStorage.removeItem(HIDDEN)
export const exportBook = (id: string) => customRaw().find((b) => b.id === id)

const newId = () => `my-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

/** Turn pasted text into a book: one display line per written line or daṇḍa, a verse per blank line, ॥ or number. */
export function parseText(name: string, lang: Lang, text: string): RawBook {
  const verses: RawWord[][][] = [[]]
  const add = (s: string) => {
    const words = s.replace(/[0-9०-९௦-௯|।॥.,;:!?"“”()\[\]-]+/g, ' ').trim().split(/\s+/).filter(Boolean)
    if (words.length) verses[verses.length - 1].push(words.map((w) => ({ w })))
  }
  for (const row of text.normalize('NFC').replace(/\r/g, '').split('\n')) {
    if (!row.trim()) { verses.push([]); continue }
    for (const chunk of row.replace(/\|\|/g, '॥').split(/(॥)/)) {
      if (chunk === '॥') verses.push([])
      else chunk.split(/[।|]/).forEach(add)
    }
  }
  const kept = verses.filter((v) => v.length)
  if (!kept.length) throw new Error('No lines found in the text.')
  return { id: newId(), lang, title: name, name, sections: [{ verses: kept.map((lines, i) => ({ n: String(i + 1), lines })) }] }
}

/** Check an imported file before keeping it. */
export function importBook(json: string): RawBook {
  let raw: RawBook
  try { raw = JSON.parse(json) } catch { throw new Error('This file is not a sloka book. Choose a .json file saved from this app.') }
  if (!raw?.name || !raw.title || !['sa', 'ta'].includes(raw.lang) || !Array.isArray(raw.sections)) throw new Error('This file is missing a name, title, language or verses.')
  raw = { ...raw, id: newId() }
  let b: Book
  try { b = build(raw) } catch { throw new Error('The verses in this file could not be read.') }
  if (!b.lines.length) throw new Error('This file has no lines.')
  return raw
}
