import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import init, { Scheme, transliterate } from '@siva-sh/vidyut'
import { artByLine, build, findArt } from '../src/books'
import { show } from '../src/translit'
import { estimate, wordMatras } from '../src/metre'
import { pluck } from '../src/tambura'
import { keyOf, opens, plain, type Lexicon } from '../src/lexicon'
import { Player } from '../src/player'
import timings from '../books/mahalakshmi-ashtakam/timings.json'
import raw from '../books/mahalakshmi-ashtakam/book.json'
import type { RawBook, Timings } from '../src/types'

const book = build(raw as unknown as RawBook)
const known = new Map<string, string>()
const slp = (s: string) => { let x = known.get(s); if (x === undefined) known.set(s, x = transliterate(s, Scheme.Devanagari, Scheme.Slp1)); return x }
beforeAll(async () => {
  const wasm = createRequire(import.meta.url).resolve('@siva-sh/vidyut/wasm-url')
  const { default: url } = await import(/* @vite-ignore */ wasm)
  await init({ module_or_path: await readFile(url instanceof URL ? url : new URL(url, 'file://')) })
})

describe('Mahalakshmi Ashtakam text', () => {
  it('has 11 verses of two lines', () => { expect(book.verses).toHaveLength(11); expect(book.lines).toHaveLength(22) })
  it('scans as anuṣṭubh: 16 syllables a line', () => {
    for (const l of book.lines) {
      const t = l.words.map((w) => slp(w.w)).join(' ')
      expect([t, (t.match(/[aAiIuUfFxXeEoO]/g) ?? []).length]).toEqual([t, 16])
    }
  })
  it('follows the anuṣṭubh pattern: 5th syllable short, 6th long, 7th short in even quarters', () => {
    for (const l of book.lines) {
      const t = l.words.map((w) => slp(w.w)).join('')
      const v = [...t.matchAll(/([aAiIuUfFxXeEoO])([^aAiIuUfFxXeEoO']*)/g)]
      const heavy = v.map((m) => /[AIUFXeEoO]/.test(m[1]) || /[MH]/.test(m[2]) || m[2].length > 1)
      expect([t, heavy[4], heavy[12], heavy[13], heavy[14]]).toEqual([t, false, false, true, false])
    }
  })
})

describe.each(readdirSync('books').filter((d) => existsSync(`books/${d}/book.json`)))('book file: %s', (id) => {
  const file = JSON.parse(readFileSync(`books/${id}/book.json`, 'utf8')) as RawBook, b = build(file)
  it('follows the template', () => {
    expect(Object.keys(file).filter((k) => !['id', 'order', 'lang', 'title', 'name', 'about', 'metre', 'art', 'artCredit', 'sources', 'vedic', 'sections'].includes(k))).toEqual([])
    if (id !== '_template') expect(file.id).toBe(id)
    expect(['sa', 'ta']).toContain(file.lang)
    expect(file.title && file.name && b.lines.length).toBeTruthy()
    for (const v of file.sections.flatMap((x) => x.verses)) if (Array.isArray(v.metre)) expect([v.n, v.metre.length]).toEqual([v.n, v.lines.length])
    for (const v of file.sections.flatMap((x) => x.verses)) if (v.en) expect([v.n, v.en.length]).toEqual([v.n, v.lines.length])
  })
  it('says where its text and any translation came from', () => {
    for (const s of file.sources ?? []) expect(s.for && s.title && (!s.url || s.url.startsWith('https://'))).toBeTruthy()
    const what = (file.sources ?? []).map((s) => s.for).join(' ')
    expect(what).toMatch(/text/)
    if (b.lines.some((l) => l.en)) expect(what).toMatch(/translation/)
  })
})

describe('Vishnu Sahasranamam text', () => {
  const v = JSON.parse(readFileSync('books/vishnu-sahasranamam/book.json', 'utf8')) as RawBook, b = build(v)
  it('runs from शुक्लाम्बरधरं to कायेन वाचा', () => {
    expect(v.sections.map((s) => s.verses.length)).toEqual([7, 16, 5, 7, 108, 22, 11])
    expect(b.lines[0].words[0].w).toBe('शुक्लाम्बरधरं')
    expect(b.lines[b.verses.at(-1)!.first].words.map((w) => w.w).join(' ')).toMatch(/^कायेन वाचा/)
  })
  it('has 16 syllables a line, but for the two that tradition keeps at 17', () => {
    const anu = v.sections.flatMap((s) => s.verses).flatMap((x) => x.lines.map((_, i) => !(Array.isArray(x.metre) ? x.metre[i] : x.metre)))
    const odd = b.lines.filter((l) => anu[l.i] && (l.words.map((w) => slp(w.w)).join(' ').match(/[aAiIuUfFxXeEoO]/g) ?? []).length !== 16).map((l) => l.words[0].w)
    expect(odd).toEqual(['विनयो', 'अपराजितः'])
  })
})

// These hold for any Sanskrit book in /books, whatever its text.
const ids = readdirSync('books').filter((d) => existsSync(`books/${d}/words.json`))
it('every Sanskrit book has its breakdowns, voices and timings', () => {
  const missing = readdirSync('books').filter((d) => d[0] !== '_' && existsSync(`books/${d}/book.json`) && JSON.parse(readFileSync(`books/${d}/book.json`, 'utf8')).lang === 'sa').flatMap((d) => ['words', 'voices', 'timings'].map((f) => `books/${d}/${f}.json`)).filter((f) => !existsSync(f))
  expect(missing).toEqual([])
})
// Audio is not in git, so this only runs where it has been made.
it.each(ids.filter((id) => existsSync(`books/${id}/audio`)))('the audio folder of %s holds exactly the sounds the app asks for', (id) => {
  const read = (f: string) => JSON.parse(readFileSync(`books/${id}/${f}`, 'utf8'))
  expect(readdirSync(`books/${id}/audio`).sort()).toEqual([...read('timings.json').lines.map((l: { f: string }) => l.f), ...read('voices.json').f].sort())
})
describe.each(ids)('word trails: %s', (id) => {
  const read = (f: string) => JSON.parse(readFileSync(`books/${id}/${f}`, 'utf8'))
  const lex = read('words.json') as Lexicon, b = build(read('book.json') as RawBook), clips = (existsSync(`books/${id}/voices.json`) ? read('voices.json').clips : {})
  const words = [...new Set(b.lines.flatMap((l) => l.words).map((w) => w.w))]
  it('every line has a translation', () => { for (const l of b.lines) expect(l.en, String(l.i)).toBeTruthy() })
  // a syllable such as हुम् has a meaning but nothing inside it
  it('every word opens, or is a single syllable with a meaning', () => expect(words.filter((w) => !opens(lex.words[keyOf(w)]) && !(lex.words[keyOf(w)]?.g && w.length <= 4))).toEqual([]))
  it('every piece on every trail exists', () => {
    const bad = Object.values(lex.words).flatMap((e) => [...(e.cuts ?? []).flatMap((c) => c.slice(0, 2) as string[]), ...[...(e.forms ?? []), ...(e.roots ?? [])].flatMap((f) => f.p), ...(e.short?.[0] ?? [])]).filter((k) => !lex.words[k])
    expect([...new Set(bad)]).toEqual([])
  })
  it('every piece except endings has a voice', () => expect(Object.keys(lex.words).filter((k) => k[0] !== '-' && !clips[k.replace(/[√=~-]/g, '')])).toEqual([]))
  it('the two halves of a cut join back into the word', { timeout: 60_000 }, () => {
    const bad: string[] = []
    for (const [k, e] of Object.entries(lex.words)) for (const [x, y, j] of e.cuts ?? []) {
      const [w, l, r] = [k, x, y].map((t) => slp(plain(t)))
      if (j) {
        const [p, q, z] = j.slice(0, 3).map((t) => slp(t!))
        const tail = (t: string) => t.replace(/[sr]$/, 'H').replace(/M$/, 'm')
        const fits = [l, l.replace(/H$/, 's'), l.replace(/H$/, 'r')].some((v) => v.endsWith(p) && r.startsWith(q) && tail(v.slice(0, -p.length) + z + r.slice(q.length)) === tail(w))
        if (!fits) bad.push(`${k}: ${x} + ${y} by ${j}`)
      } else if ((l + r).replace(/[HsrMm]/g, '') !== w.replace(/[HsrMm]/g, '')) bad.push(`${k}: ${x} + ${y}`)
    }
    expect(bad.slice(0, 12).join('; ')).toBe('')
  })
  it('every derivation by rule ends on the word itself', () => {
    const bad: string[] = []
    for (const [k, e] of Object.entries(lex.words)) for (const f of [...(e.forms ?? []), ...(e.roots ?? [])]) if (f.s?.length && whole(f.s.at(-1)![1]) !== whole(plain(k))) bad.push(`${k}: ${f.s.at(-1)![1]}`)
    expect(bad.slice(0, 5)).toEqual([])
  })
})

describe('the split a scholar would choose is among those offered', () => {
  const lex = JSON.parse(readFileSync('books/mahalakshmi-ashtakam/words.json', 'utf8')) as Lexicon
  const answers = JSON.parse(readFileSync('test/answers/splits.json', 'utf8')) as Record<string, string[]>
  const same = (a: string, b: string) => whole(plain(a)).replace(/s$/, 'r') === whole(b)
  const offers = (k: string, want: string[], top = 99): boolean => (want.length === 1 && same(k, want[0])) || (lex.words[k]?.cuts ?? []).slice(0, top).some(([a, b]) => want.some((_, n) => n > 0 && offers(a, want.slice(0, n), top) && offers(b, want.slice(n), top)))
  it('for at least nine words in ten', () => {
    const missed = Object.entries(answers).filter(([w, want]) => !offers(keyOf(w), want)).map(([w]) => w)
    if (missed.length) console.log('not offered:', missed.join(' '))
    expect(missed.length / Object.keys(answers).length).toBeLessThan(0.1)
  })
  it('and is the one suggested for at least four in five', () => {
    const wrong = Object.entries(answers).filter(([w, want]) => lex.words[keyOf(w)].likely !== 'cut' || !offers(keyOf(w), want, 1)).map(([w]) => w)
    if (wrong.length) console.log('suggested otherwise:', wrong.length, wrong.join(' '))
    expect(wrong.length / Object.keys(answers).length).toBeLessThan(0.2)
  })
})

describe('my own pace', () => {
  it('plays back at the tapped speed, chant on or off, whatever the speed was before', async () => {
    vi.useFakeTimers()
    const store = new Map<string, string>()
    vi.stubGlobal('Audio', class { pause() {} play() { return Promise.resolve() } removeAttribute() {} })
    vi.stubGlobal('window', globalThis); vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) })
    const make = () => new Player(build(raw as unknown as RawBook, timings as unknown as Timings, (f) => f))
    const p = make()
    p.setOptions({ voice: false, rate: 0.6 }); p.startPace()
    await vi.advanceTimersByTimeAsync(9000); p.tap()                         // a slow start is not the reader’s pace
    for (let i = 1; i < 4; i++) { await vi.advanceTimersByTimeAsync(p.lines[i].dur * 1500); p.tap() }
    p.finishPace()
    const q = make(); q.setOptions({ voice: false, rate: 'mine' })           // remembered
    for (const i of [0, 2, 10, 21]) expect(q.speed(i)).toBeCloseTo(1 / 1.5, 1)
    void q.play()
    await vi.advanceTimersByTimeAsync(q.lines[0].dur * 1500 - 300); expect(q.view.line).toBe(0)
    expect(q.view.t / q.lines[0].dur).toBeGreaterThan(0.9)                   // the fill has kept step
    await vi.advanceTimersByTimeAsync(600); expect(q.view.line).toBe(1)
    q.pause(); q.setOptions({ voice: true }); expect(q.speed(5)).toBeCloseTo(1 / 1.5, 1)
    vi.useRealTimers(); vi.unstubAllGlobals()
  })
})

describe('chant switched off', () => {
  it('keeps the chant’s timing and never loads its sound', async () => {
    vi.useFakeTimers()
    const asked: string[] = [], store = new Map<string, string>()
    vi.stubGlobal('Audio', class { pause() {} play() { return Promise.resolve() } removeAttribute() {} })
    vi.stubGlobal('window', globalThis); vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) })
    vi.stubGlobal('fetch', (u: string) => { asked.push(u); return Promise.reject(new Error('no')) })
    const p = new Player(build(raw as unknown as RawBook, timings as unknown as Timings, (f) => f))
    p.setOptions({ voice: false }); void p.play()
    const first = p.lines[0].dur
    await vi.advanceTimersByTimeAsync((first - 0.3) * 1000); expect(p.view.line).toBe(0)
    await vi.advanceTimersByTimeAsync(600); expect(p.view.line).toBe(1)
    expect(asked).toEqual([])
    p.pause(); vi.useRealTimers(); vi.unstubAllGlobals()
  })
})

describe('scripts', () => {
  it('writes IAST', () => {
    expect(show('शङ्खचक्रगदाहस्ते', 'sa', 'iast')).toBe('śaṅkhacakragadāhaste')
    expect(show('नमोऽस्तु', 'sa', 'iast')).toBe('namo’stu')
    expect(show('सर्वदुःखहरे', 'sa', 'iast')).toBe('sarvaduḥkhahare')
  })
  it('writes Tamil with sound marks', () => {
    expect(show('गदा', 'sa', 'taml')).toBe('க³தா³')
    expect(show('शङ्ख', 'sa', 'taml')).toBe('ஶங்க²')
    expect(show('नमस्ते', 'sa', 'taml')).toBe('நமஸ்தே')
    expect(show('कृष्ण', 'sa', 'taml')).toBe('க்ருஷ்ண')
    expect(show('भक्तिमान्नरः', 'sa', 'taml')).toBe('ப⁴க்திமான்னர꞉')
  })
  it('ignores Vedic accents in IAST', () => expect(show('नम॑स्ते', 'sa', 'iast')).toBe('namaste'))
  it('romanises Tamil', () => {
    expect(show('சீதக் களபச்', 'ta', 'iast')).toBe('cītak kaḷapac')
    expect(show('விநாயகர் அகவல்', 'ta', 'iast')).toBe('vināyakar akaval')
  })
})

describe('silent timing', () => {
  it('counts long and short syllables', () => {
    expect(wordMatras(['नमः'], 'sa')).toEqual([3])
    expect(wordMatras(['देवि'], 'sa')).toEqual([3])
    expect(wordMatras(['सर्व'], 'sa')).toEqual([3])
  })
})

describe('books and art', () => {
  it('gives each line its own picture, the shortest run first', () => {
    const b = { ...book, id: 'mb' }
    const art = artByLine(b, new Map([['mb:lines-1-4', 'A'], ['mb:lines-3', 'B'], ['mb:verse-3', 'C'], ['lakshmi', 'D'], ['other:lines-1-22', 'X']]))
    expect(art.slice(0, 8)).toEqual(['A', 'A', 'B', 'A', 'C', 'C', 'D', 'D'])
  })
  it('does not guess when a verse number is used twice', () => {
    const v = (n: string) => ({ n, lines: [[{ w: 'अ' }]] })
    const b = build({ id: 'x', lang: 'sa', title: 'x', name: 'x', sections: [{ verses: [v('1'), v('2')] }, { verses: [v('1')] }] })
    expect(b.verses.map((x) => x.art)).toEqual([[], ['verse-2'], []])
  })
  it('falls back from verse to form to deity', () => {
    const m = new Map([['lakshmi', 'A'], ['lakshmi/garuda', 'B'], ['mb:verse-3', 'C']])
    expect(findArt('mb', ['verse-2', 'lakshmi/garuda'], m)).toBe('B')
    expect(findArt('mb', ['verse-3', 'lakshmi'], m)).toBe('C')
    expect(findArt('mb', ['lakshmi/conch'], m)).toBe('A')
    expect(findArt('mb', ['shiva'], m)).toBeUndefined()
  })
})

it('tambura string is in tune and does not clip', () => {
  const r = 24000, s = pluck(130, r)
  let max = 0; for (const x of s) max = Math.max(max, Math.abs(x))
  expect(max).toBeLessThanOrEqual(0.91)
  const at = r, n = 4800
  const corr = (lag: number) => { let c = 0; for (let i = 0; i < n; i++) c += s[at + i] * s[at + i + lag]; return c }
  let best = 0, lag = 0
  for (let l = 120; l < 260; l++) if (corr(l) > best) { best = corr(l); lag = l }
  expect(r / lag).toBeGreaterThan(127); expect(r / lag).toBeLessThan(133)
})

/** Pieces joined by sound; m/ṃ and a final r/ḥ are the same sound written two ways. */
const dotless = (s: string) => s.replace(/M(?=[kKgG])/g, 'N').replace(/M(?=[cCjJ])/g, 'Y').replace(/M(?=[wWqQ])/g, 'R').replace(/M(?=[tTdD])/g, 'n')
function whole(s: string) { return dotless(s.split(' + ').map(slp).join('')).replaceAll('M', 'm').replace(/H$/, 'r') }
