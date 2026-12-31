import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { beforeAll, describe, expect, it } from 'vitest'
import init, { Sandhi, Scheme, transliterate } from '@siva-sh/vidyut'
import { build, findArt, importBook, parseText } from '../src/books'
import { show } from '../src/translit'
import { estimate, wordMatras } from '../src/metre'
import { pluck } from '../src/tambura'
import { analyse, reach, relatives } from '../src/lexicon'
import timings from '../books/mahalakshmi-ashtakam/timings.json'
import raw from '../books/mahalakshmi-ashtakam/book.json'
import type { RawBook, Word } from '../src/types'

const book = build(raw as unknown as RawBook)
const slp = (s: string) => transliterate(s, Scheme.Devanagari, Scheme.Slp1)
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

describe('word splits', () => {
  const words = [...new Map(book.lines.flatMap((l) => l.words).map((w) => [w.w, w])).values()]
  it('every word has a meaning', () => { for (const w of words) expect(w.g, w.w).toBeTruthy() })
  it('three or more parts have the joins in between', () => {
    for (const w of words) if (w.p) expect([w.w, w.b?.length ?? 0]).toEqual([w.w, w.p.length - 2])
  })
  it('parts rejoin into the word by sandhi rules', () => {
    const s = new Sandhi()
    const norm = (x: string) => x.replace(/[\s']/g, '').replace(/M(?=[kKgG])/g, 'N').replace(/M$/, 'm')
    const bad: string[] = []
    const check = (a: string, b: string, whole: string) => {
      const [x, y, z] = [slp(a), slp(b), slp(whole)]
      // Vidyut joins from the underlying form, where visarga is s
      const joined = s.join(x.replace(/H$/, 's'), y)
      const splits = s.splitAll(z) as { first: string; second: string }[]
      const ok = norm(x + y) === norm(z) || norm(joined) === norm(z) ||
        splits.some((q) => norm(q.first) === norm(x) && norm(q.second) === norm(y))
      if (!ok) bad.push(`${x} + ${y} = ${joined}, expected ${z}`)
    }
    const run = (w: Word) => {
      if (!w.p) return
      const steps = [w.p[0][0], ...(w.b ?? []), w.w]
      for (let i = 1; i < w.p.length; i++) check(steps[i - 1], w.p[i][0], steps[i])
    }
    words.forEach(run)
    expect(bad).toEqual([])
  })
})

describe('breaking words down to the root', () => {
  const words = [...new Set(book.lines.flatMap((l) => l.words).map((w) => w.w))]
  const pieces = new Set(words.flatMap((w) => [...reach(book, w)]))
  it('every line has a translation', () => { for (const l of book.lines) expect(l.en, String(l.i)).toBeTruthy() })
  it('every trail ends at a root, ending, prefix or base word, with a meaning at every step', () => {
    for (const p of pieces) { const a = analyse(book, p); expect([p, a.kind]).not.toEqual([p, 'unknown']); expect(a.g, p).toBeTruthy() }
  })
  it('no trail loops back on itself', () => {
    const walk = (t: string, path: string[]) => { expect(path).not.toContain(t); for (const p of analyse(book, t).pieces) walk(p.t, [...path, t]) }
    words.forEach((w) => walk(w, []))
  })
  it('goes from a compound to its verbal root', () => {
    let t = 'सुरपूजिते'; const trail = [t]
    while (analyse(book, t).pieces.length) { const p = analyse(book, t).pieces; t = (p.find((x) => /पूज/.test(x.t)) ?? p[0]).t; trail.push(t) }
    expect(trail).toEqual(['सुरपूजिते', 'पूजिते', 'पूजिता', 'पूजित', '√पूज्'])
  })
  it('finds words that share a root', () => expect(relatives(book, '√दा', 'वरदा').map((w) => w.w)).toEqual(expect.arrayContaining(['सर्ववरदे', 'सिद्धिबुद्धिप्रदे', 'भुक्तिमुक्तिप्रदायिनि'])))
  it('every piece except endings has a voice', () => {
    const clips = timings.say.clips as Record<string, unknown>
    expect([...pieces].filter((p) => !p.startsWith('-') && !clips[p.replace(/[√-]/g, '')])).toEqual([])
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
  it('fits a saved pace', () => {
    const e = estimate(['சீதக்', 'களபச்'], 'ta', 4)
    expect(e.dur).toBeCloseTo(4)
    expect(e.times[1][0]).toBeCloseTo(e.times[0][1])
  })
})

describe('books and art', () => {
  it('splits pasted text', () => {
    const b = build(parseText('x', 'sa', 'अ क । ख ग ॥ १ ॥\nघ ङ |\nच छ ॥ २ ॥'))
    expect(b.verses).toHaveLength(2); expect(b.lines).toHaveLength(4)
  })
  it('rejects bad files', () => { expect(() => importBook('{}')).toThrow(/missing/); expect(() => importBook('x')).toThrow(/not a sloka book/) })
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

describe('Pāṇini’s rules', () => {
  const lex = JSON.parse(readFileSync('lexicon/sa.json', 'utf8')) as Record<string, { p?: string[]; s?: [string, string, string][] }>
  it('ends every confirmed derivation on the word itself', () => {
    const bad = Object.entries(lex).filter(([k, e]) => {
      if (!e.s) return false
      return whole(e.s.at(-1)![2]) !== whole(k)
    }).map(([k, e]) => `${k}: ${e.s!.at(-1)![2]}`)
    expect(bad).toEqual([])
  })
  it('never claims rules for a word that is not split', () => {
    expect(Object.entries(lex).filter(([, e]) => e.s && !e.p).map(([k]) => k)).toEqual([])
  })
})
/** Pieces joined by sound; m/ṃ and a final r/ḥ are the same sound written two ways. */
function whole(s: string) { return s.split(' + ').map(slp).join('').replaceAll('M', 'm').replace(/H$/, 'r') }
