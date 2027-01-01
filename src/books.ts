import type { Book, Line, RawBook, RawWord, Timings, Verse, Word } from './types'
import { estimate } from './metre'

// Every folder in /books becomes a book, except those whose name starts with _ (the template).
// Adding or deleting a folder is all it takes.
const raws = import.meta.glob<RawBook>(['/books/*/book.json', '!/books/_*/**'], { eager: true, import: 'default' })
const timings = import.meta.glob<Timings>('/books/*/timings.json', { eager: true, import: 'default' })
const wordFiles = import.meta.glob<string>('/books/*/words.json', { eager: true, query: '?url', import: 'default' })
const samasaFiles = import.meta.glob<string>('/books/*/samasa.txt', { eager: true, query: '?url', import: 'default' })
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

/** The picture for each line. One drawn for a run of lines, `lines-12-15` or `lines-12`, comes before the verse's own tags; the shortest run wins. */
export function artByLine(book: Pick<Book, 'id' | 'lines'>, has: Map<string, string> = images): (string | undefined)[] {
  const runs = [...has].flatMap(([k, url]) => {
    const m = k.startsWith(`${book.id}:`) && /^lines-(\d+)(?:-(\d+))?$/.exec(k.slice(book.id.length + 1))
    return m ? [{ from: +m[1], to: +(m[2] ?? m[1]), url }] : []
  }).sort((a, b) => (a.to - a.from) - (b.to - b.from))
  return book.lines.map((l) => runs.find((r) => l.i + 1 >= r.from && l.i + 1 <= r.to)?.url ?? findArt(book.id, l.verse.art, has))
}

export function build(raw: RawBook, t?: Timings, url: (f: string) => string | undefined = () => undefined, words?: string, voices?: string, samasa?: string): Book {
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
  // where numbering starts again in each section, a number does not say which verse is meant
  const nums = raw.sections.flatMap((s) => s.verses.map((v) => v.n)), only = (n?: string) => !!n && nums.indexOf(n) === nums.lastIndexOf(n)
  for (const s of raw.sections) for (const v of s.verses) {
    const verse: Verse = {
      i: verses.length, n: v.n, section: s.title ?? '', first: lines.length,
      art: [only(v.n) && `verse-${v.n}`, v.art, s.art, raw.art].filter((x): x is string => !!x),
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
    sources: raw.sources ?? [], vedic: !!raw.vedic, art: raw.art ? [raw.art] : [], artCredit: raw.artCredit, lines, verses,
    tonic: t?.tonic, words, samasa, voices: voices ? { url: voices, file: url } : undefined,
  }
}

const builtIn = Object.entries(raws).map(([p, raw]) => {
  const dir = p.replace(/book\.json$/, '')
  const sound = soundOf(dir.split('/')[2])
  return build(raw, timings[`${dir}timings.json`], sound, wordFiles[`${dir}words.json`], sound ? voiceFiles[`${dir}voices.json`] : undefined, samasaFiles[`${dir}samasa.txt`])
})

export const library = (): Book[] => [...builtIn].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
