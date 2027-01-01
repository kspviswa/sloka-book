import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import init, { Scheme, transliterate } from '@siva-sh/vidyut'
import { artByLine, build, findArt } from '../src/books'
import { show, sung, toDeva, unaccented } from '../src/translit'
import { estimate, wordMatras } from '../src/metre'
import { pluck } from '../src/tambura'
import { entryFor, keyOf, members, opens, plain, type Lexicon } from '../src/lexicon'
import { sungOf, units } from '../src/mine'
import { cutInto, readMembers, tapWord } from '../src/samasa'
import { Player } from '../src/player'
import timings from '../books/mahalakshmi-ashtakam/timings.json'
import raw from '../books/mahalakshmi-ashtakam/book.json'
import type { RawBook, Timings, Word } from '../src/types'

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

describe('Sri Rudram text', () => {
  const b = build(JSON.parse(readFileSync('books/sri-rudram/book.json', 'utf8')) as RawBook), line = (i: number) => b.lines.at(i)!.words.map((w) => w.w).join(' ')
  const all = b.lines.map((l) => unaccented(l.words.map((w) => w.w).join(' ')))
  it('runs from ॐ नमो भगवते रुद्राय through eleven anuvākas each of Namakam and Chamakam to शान्तिः', () => {
    expect(all[0]).toBe('ॐ नमो भगवते रुद्राय'); expect(all.at(-1)).toMatch(/शान्तिः$/)
    for (const part of ['Namakam', 'Chamakam']) expect(new Set(b.verses.map((v) => v.section).filter((s) => s.startsWith(part))).size).toBe(11)
  })
  it('counts as the Chamakam counts: odd numbers to 33, then fours to 48', () => {
    const t = all.join(' ')
    for (const w of ['एका', 'तिस्रश्च', 'त्रयस्त्रिꣳशच्च', 'चतस्रश्च', 'मेऽष्टाचत्वारिꣳशच्च']) expect(t).toContain(w)
    expect(t.match(/इन्द्रश्च/g)).toHaveLength(20)
  })
  it('has svara marks, never at the head of a word', () => {
    expect(b.lines.filter((_, i) => !/[॒॑]/.test(line(i))).map((l) => l.i).length).toBeLessThan(4)
    expect(b.lines.flatMap((l) => l.words).filter((w) => /^[॒॑ꣳःं]/.test(w.w)).map((w) => w.w)).toEqual([])
  })
})

// These hold for any Sanskrit book in /books, whatever its text.
const ids = readdirSync('books').filter((d) => existsSync(`books/${d}/words.json`))
const vedic = (id: string) => !!(JSON.parse(readFileSync(`books/${id}/book.json`, 'utf8')) as RawBook).vedic
it('every Sanskrit book has its breakdowns and spoken words, and a chant unless it is Vedic', () => {
  const missing = readdirSync('books').filter((d) => d[0] !== '_' && existsSync(`books/${d}/book.json`) && JSON.parse(readFileSync(`books/${d}/book.json`, 'utf8')).lang === 'sa').flatMap((d) => (vedic(d) ? ['words', 'voices'] : ['words', 'voices', 'timings']).map((f) => `books/${d}/${f}.json`)).filter((f) => !existsSync(f))
  expect(missing).toEqual([])
  expect(ids.filter((d) => vedic(d) && existsSync(`books/${d}/timings.json`))).toEqual([])   // a computer must not chant the Veda
})
// Audio is not in git, so this only runs where it has been made.
it.each(ids.filter((id) => existsSync(`books/${id}/audio`)))('the audio folder of %s holds exactly the sounds the app asks for', (id) => {
  const read = (f: string) => JSON.parse(readFileSync(`books/${id}/${f}`, 'utf8'))
  expect(readdirSync(`books/${id}/audio`).sort()).toEqual([...(vedic(id) ? [] : read('timings.json').lines).map((l: { f: string }) => l.f), ...read('voices.json').f].sort())
})
describe.each(ids)('word trails: %s', (id) => {
  const read = (f: string) => JSON.parse(readFileSync(`books/${id}/${f}`, 'utf8'))
  const lex = read('words.json') as Lexicon, b = build(read('book.json') as RawBook), clips = (existsSync(`books/${id}/voices.json`) ? read('voices.json').clips : {})
  const words = [...new Set(b.lines.flatMap((l) => l.words).map((w) => w.w))]
  it('every line has a translation', () => { for (const l of b.lines) expect(l.en, String(l.i)).toBeTruthy() })
  // a syllable such as हुम् has a meaning but nothing inside it
  // and the grammar does not know every Vedic form, but each must still have its meaning
  it('every word opens, or is a single syllable with a meaning', () => {
    const shut = words.filter((w) => !opens(lex.words[keyOf(w)]))
    expect(shut.filter((w) => !(lex.words[keyOf(w)]?.g && (w.length <= 4 || vedic(id))))).toEqual([])
    expect(shut.length / words.length).toBeLessThan(0.05)
  })
  it('every piece on every trail exists', () => {
    const bad = Object.values(lex.words).flatMap((e) => [...(e.cuts ?? []).flatMap((c) => c.slice(0, 2) as string[]), ...[...(e.forms ?? []), ...(e.roots ?? [])].flatMap((f) => f.p), ...(e.short?.[0] ?? [])]).filter((k) => !lex.words[k])
    expect([...new Set(bad)]).toEqual([])
  })
  it('every word, and every piece except endings, has a voice', () => expect([...words.map(unaccented), ...Object.keys(lex.words)].filter((k) => k[0] !== '-' && !clips[k.replace(/[√=~-]/g, '')])).toEqual([]))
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

it('opens a compound into its member words in one step', () => {
  const lex = JSON.parse(readFileSync('books/vishnu-sahasranamam/words.json', 'utf8')) as Lexicon
  expect(members(lex, keyOf('श्रीविष्णोर्दिव्यसहस्रनामस्तोत्रमहामन्त्रस्य')).map(plain)).toEqual(['श्री', 'विष्णोः', 'दिव्य', 'सहस्रनाम', 'स्तोत्र', 'महामन्त्रस्य'])
  expect(entryFor(lex, 'दिव्य')).toMatch(/दिव्य$/); expect(lex.words[entryFor(lex, 'विष्णोः')]).toBeTruthy()
})

describe.each(['mahalakshmi-ashtakam', 'vishnu-sahasranamam', 'sri-rudram'])('the member words written down for %s', (id) => {
  const lex = JSON.parse(readFileSync(`books/${id}/words.json`, 'utf8')) as Lexicon
  const rows = readFileSync(`books/${id}/samasa.txt`, 'utf8').split('\n').filter((x) => x.includes(' = ')).map((x) => x.split(' = ')).map(([w, m]) => [w, m.split(' + ')] as [string, string[]])
  it('spell the long word, in order', () => {
    const roman = (w: string) => show(w, 'sa', 'iast').replace(/[’'\s]/g, '').replace(/m̐|[ṃṅñṇnm]/g, 'n').replace(/ṭ/g, 't')
    const bad = rows.filter(([w, ms]) => {
      let rest = roman(w)          // joining changes only the ends of a member, never its middle
      return !ms.every((m) => { const r = roman(m).replace(/^[sś](?=..)/, '').replace(/as$/, 'aḥ').replace(/au$/, 'a'), core = r.replace(/^[aāiīuūṛeo](?=..)/, '').replace(/(aḥ|.)$/, '').replace(/^(.)[aāiīuū]$/, '$1'), at = rest.indexOf(core); if (at < 0) return false; rest = rest.slice(at + core.length); return true })
    })
    expect(bad.map(([w, m]) => `${w} = ${m.join(' + ')}`)).toEqual([])
  })
  it('can each be split by a tap, with the same sounds for the chant', () => {
    const known = readMembers(readFileSync(`books/${id}/samasa.txt`, 'utf8')), raw = JSON.parse(readFileSync(`books/${id}/book.json`, 'utf8')) as RawBook
    const bad: string[] = []
    for (const w of new Set(build(raw).lines.flatMap((l) => l.words.map((x) => x.w)))) {
      const m = known.get(keyOf(w)), cut = m && cutInto(w, m)
      if (m && (!cut || cut.length !== m.length || cut.map(sungOf).join('') !== w || cut.map((c) => (typeof c === 'string' ? c : c[1])).join() !== m.join())) bad.push(w)
    }
    expect(bad).toEqual([])
  })
  it('have reached the breakdowns', () => {
    expect(lex.read).toBe(true)
    expect(rows.filter(([w, ms]) => members(lex, entryFor(lex, w)).length !== ms.length).map(([w]) => w)).toEqual([])
    expect(Object.values(lex.words).filter((e) => e.m && !e.by)).toEqual([])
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

describe('the reader’s own way of reciting', () => {
  const store = new Map<string, string>()
  const make = (r: unknown = raw) => new Player(build(r as RawBook, timings as unknown as Timings, (f) => f))
  const solo = { voice: false, mine: true, rate: 1 }
  beforeEach(() => {
    vi.useFakeTimers(); store.clear()
    vi.stubGlobal('Audio', class { pause() {} play() { return Promise.resolve() } removeAttribute() {} })
    vi.stubGlobal('window', globalThis); vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) })
  })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
  /** Which lines are sung, in order, until it stops by itself or `max` is reached. */
  const sung = async (p: Player, max = 12) => {
    const out: number[] = []; let last = ''
    const off = p.subscribe(() => { const k = `${p.view.line}/${p.view.round}`; if (p.view.playing && k !== last) { last = k; out.push(p.view.line) } })
    void p.play()
    for (let i = 0; i < 400 && p.view.playing && out.length < max; i++) await vi.advanceTimersByTimeAsync(500)
    p.pause(); off(); return out.slice(0, max)
  }

  it('keeps the pace that is tapped, waiting at each line, and remembers it', async () => {
    const p = make(); p.setOptions({ ...solo, tap: true }); void p.play()
    await vi.advanceTimersByTimeAsync(20000); expect(p.view.line).toBe(0)    // waits for the tap
    p.tap(); p.tap()                                                          // the second is an accident
    expect(p.view.line).toBe(1)
    for (let i = 1; i < 4; i++) { await vi.advanceTimersByTimeAsync(p.lines[i].dur * 1500); p.tap() }
    p.pause()
    const q = make(); q.setOptions({ ...solo, rate: 'mine' })
    for (const i of [0, 2, 10, 21]) expect(q.speed(i)).toBeCloseTo(1 / 1.5, 1)  // a slow start is not the reader’s pace
    void q.play()
    await vi.advanceTimersByTimeAsync(q.lines[0].dur * 1500 - 300); expect(q.view.line).toBe(0)
    await vi.advanceTimersByTimeAsync(600); expect(q.view.line).toBe(1)
    // tapping one line again changes only that line
    q.pause(); q.setOptions({ tap: true }); q.seek(7); void q.play(); await vi.advanceTimersByTimeAsync(q.lines[7].dur * 1000); q.tap(); q.pause()
    expect(q.speed(7)).toBeCloseTo(1, 1); expect(q.speed(2)).toBeCloseTo(1 / 1.5, 1)
    q.forgetPace(); expect(make().hasPace).toBe(false)
  })
  it('passes over hidden lines, and remembers them', async () => {
    make().change({ hidden: [0, 2, 3] })
    const p = make(); p.setOptions(solo)
    expect(await sung(p, 3)).toEqual([1, 4, 5])
    p.setOptions({ mine: false }); p.seek(0); expect(await sung(p, 3)).toEqual([0, 1, 2])   // the Workbench shows the whole text
    p.setOptions(solo); p.change({ hidden: p.lines.map((l) => l.i) }); await p.play()
    expect(p.view.playing).toBe(false); expect(p.view.error).toMatch(/hidden/)
  })
  it('sings a repeat as often as asked, then goes on', async () => {
    const p = make(); p.setOptions(solo); p.change({ loops: [{ from: 1, to: 3, times: 2 }], hidden: [2] })
    expect(await sung(p, 7)).toEqual([0, 1, 3, 1, 3, 4, 5])
    const q = make(); q.setOptions(solo); q.change({ hidden: [], loops: [{ from: 21, to: 21, times: 3 }] }); q.seek(20)
    expect(await sung(q)).toEqual([20, 21, 21, 21]); expect(q.view.playing).toBe(false)
    expect(await sung(q, 2)).toEqual([0, 1])                                  // and begins again from the top
  })
  it('puts the reader’s words in a line, keeps the rest, and has no recording for it', () => {
    const p = make(), was = p.lines[1].words
    p.change({ words: { 1: [was[0].w, 'देवि', ...was.slice(1).map((w) => w.w)] } })
    const q = make(), l = q.lines[1]
    expect(l.words.map((w) => w.w)).toEqual([was[0].w, 'देवि', ...was.slice(1).map((w) => w.w)])
    expect(l.words[0].g).toBe(was[0].g); expect(l.words[1].mine).toBe(true)
    expect(l.audio).toBeUndefined(); expect(l.times).toHaveLength(l.words.length); expect(l.dur).toBeGreaterThan(book.lines[1].words.length)
    expect(q.lines[0]).toBe(q.book.lines[0])
    q.change({ words: {} }); expect(make().lines[1].audio).toBeTruthy()
  })
  it('splits a long word without losing the chant, its timing or its meaning', () => {
    const p = make(), l0 = p.lines[1], first = l0.words[0].w, u = units(first)
    p.setWords(1, [u.slice(0, 2).join(''), u.slice(2).join(''), ...l0.words.slice(1).map((w) => w.w)])
    const l = make().lines[1]
    expect(l.audio).toBe(l0.audio); expect(l.dur).toBe(l0.dur); expect(l.words).toHaveLength(l0.words.length + 1)
    expect(l.words[0].of).toBe(l.words[1].of); expect(l.words[0].of?.g).toBe(l0.words[0].g)
    expect(l.times[0][0]).toBe(l0.times[0][0]); expect(l.times[1][1]).toBeCloseTo(l0.times[0][1], 6); expect(l.times[0][1]).toBeCloseTo(l.times[1][0], 6); expect(l.times[0][1]).toBeGreaterThan(l.times[0][0])
    expect(l.times[2][0]).toBeCloseTo(l0.times[1][0], 6); expect(l.times.at(-1)![1]).toBeCloseTo(l0.times.at(-1)![1], 6)
  })
  it('writes a piece as it stands alone while the chant sings it joined', () => {
    const p = make(), l0 = p.lines[1], u = units(l0.words[0].w), a = u.slice(0, 2).join(''), b = u.slice(2).join('')
    p.setWords(1, [[a, a + 'ः'], b, ...l0.words.slice(1).map((w) => w.w)])
    const l = make().lines[1]
    expect(l.words[0]).toMatchObject({ w: a, as: a + 'ः', of: { g: l0.words[0].g } }); expect(l.audio).toBe(l0.audio); expect(l.dur).toBe(l0.dur)
  })
  it('offers cuts only where every piece can be sung', () => {
    expect(units('श्रीविष्णोर्दिव्यसहस्रनाम')).toEqual(['श्री', 'वि', 'ष्', 'णो', 'र्', 'दि', 'व्', 'य', 'स', 'ह', 'स्', 'र', 'ना', 'म'])
    expect(units('विष्णुम्')).toEqual(['वि', 'ष्', 'णुम्'])
    for (const w of new Set(book.lines.flatMap((l) => l.words.map((x) => x.w)))) expect(units(w).join('')).toBe(w)
  })
  it('opens a tapped word into its samasa members, and joins it again', () => {
    const known = readMembers('योगजे = योग + जे\n'), words: Word[] = [{ w: 'देवि' }, { w: 'योगजे' }, { w: 'योगजे' }]
    expect(tapWord(words, 0, known)).toBeUndefined()
    expect(tapWord(words, 1, known)).toEqual(['देवि', 'योग', 'जे', 'योगजे'])
    const of = words[1], split: Word[] = [words[0], { w: 'योग', of }, { w: 'जे', of }, { w: 'योग', of }, { w: 'जे', of }]
    expect(tapWord(split, 4, known)).toEqual(['देवि', 'योग', 'जे', 'योगजे'])
    expect(tapWord(split, 1, known)).toEqual(['देवि', 'योगजे', 'योग', 'जे'])
    expect(cutInto('सर्वविघ्नोपशान्तये', ['सर्व', 'विघ्न', 'उपशान्तये'])).toEqual(['सर्व', ['विघ्नो', 'विघ्न'], ['पशान्तये', 'उपशान्तये']])
  })
  it('keeps a change on its own line when the book gains a line above it', () => {
    make().change({ hidden: [5] })
    const longer = structuredClone(raw) as unknown as RawBook
    longer.sections[0].verses.unshift({ lines: [[{ w: 'ॐ' }]] })
    expect(make(longer).mine.hidden).toEqual([6])
  })
  it('survives a damaged record', () => { store.set('sloka.mine.mahalakshmi-ashtakam', '{"hidden":3}'); expect(make().mine.hidden).toEqual([]) })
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
  it('reads English letters back into Devanagari, for every word in every book', () => {
    const words = readdirSync('books').filter((d) => existsSync(`books/${d}/book.json`) && d[0] !== '_').map((d) => JSON.parse(readFileSync(`books/${d}/book.json`, 'utf8')) as RawBook).filter((b) => b.lang === 'sa').flatMap((b) => build(b).lines.flatMap((l) => l.words.map((w) => w.w)))
    expect([...new Set(words)].filter((w) => toDeva(show(w, 'sa', 'iast')) !== unaccented(w.normalize('NFC')))).toEqual([])
    expect(toDeva("namaste mahaamaaye viShNuM oM so'ham")).toBe('नमस्ते महामाये विष्णुं ॐ सोऽहम्')
  })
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
    expect(show('भक्तिमान्नरः', 'sa', 'taml')).toBe('ப⁴க்திமான்னர:')
  })
  it('ignores Vedic accents in IAST', () => expect(show('नम॑स्ते', 'sa', 'iast')).toBe('namaste'))
  it('keeps Vedic svara on the vowel in English letters and on the syllable in Tamil', () => {
    expect(sung('नम॑स्ते', 'sa', 'iast')).toEqual([['nam'], ['a', 'fall'], ['ste']])
    expect(sung('रु॒द्राय॑', 'sa', 'iast')).toEqual([['r'], ['u', 'low'], ['drāy'], ['a', 'fall']])
    expect(sung('रु॒द्राय॑', 'sa', 'taml')).toEqual([['ரு', 'low'], ['த்³ரா'], ['ய', 'fall']])
    expect(sung('नमः॑', 'sa', 'iast')).toEqual([['nam'], ['a', 'fall'], ['ḥ']])
    expect(sung('तेषा॑ꣳ', 'sa', 'iast')).toEqual([['teṣ'], ['ā', 'fall'], ['gṃ']])
    expect(toDeva('teṣāgṃ')).toBe('तेषाꣳ')
  })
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
