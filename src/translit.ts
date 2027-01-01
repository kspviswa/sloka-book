import type { Lang, Script } from './types'

const V = 'अआइईउऊऋॠऌएऐओऔ'
const SIGNS = ' ािीुूृॄॢेैोौ'
const V_IAST = ['a', 'ā', 'i', 'ī', 'u', 'ū', 'ṛ', 'ṝ', 'ḷ', 'e', 'ai', 'o', 'au']
const V_TAML = ['அ', 'ஆ', 'இ', 'ஈ', 'உ', 'ஊ', 'ரு', 'ரூ', 'லு', 'ஏ', 'ஐ', 'ஓ', 'ஔ']
const S_TAML = ['', 'ா', 'ி', 'ீ', 'ு', 'ூ', '்ரு', '்ரூ', '்லு', 'ே', 'ை', 'ோ', 'ௌ']
const C: Record<string, [string, string, string?]> = {
  क: ['k', 'க'], ख: ['kh', 'க', '²'], ग: ['g', 'க', '³'], घ: ['gh', 'க', '⁴'], ङ: ['ṅ', 'ங'],
  च: ['c', 'ச'], छ: ['ch', 'ச', '²'], ज: ['j', 'ஜ'], झ: ['jh', 'ஜ', '²'], ञ: ['ñ', 'ஞ'],
  ट: ['ṭ', 'ட'], ठ: ['ṭh', 'ட', '²'], ड: ['ḍ', 'ட', '³'], ढ: ['ḍh', 'ட', '⁴'], ण: ['ṇ', 'ண'],
  त: ['t', 'த'], थ: ['th', 'த', '²'], द: ['d', 'த', '³'], ध: ['dh', 'த', '⁴'], न: ['n', 'ந'],
  प: ['p', 'ப'], फ: ['ph', 'ப', '²'], ब: ['b', 'ப', '³'], भ: ['bh', 'ப', '⁴'], म: ['m', 'ம'],
  य: ['y', 'ய'], र: ['r', 'ர'], ल: ['l', 'ல'], व: ['v', 'வ'], ळ: ['ḻ', 'ள'],
  श: ['ś', 'ஶ'], ष: ['ṣ', 'ஷ'], स: ['s', 'ஸ'], ह: ['h', 'ஹ'],
}
const NASAL: [string, string][] = [['कखगघ', 'ங்'], ['चछजझ', 'ஞ்'], ['टठडढ', 'ண்'], ['तथदध', 'ந்']]
const ACCENTS = /[\u0951\u0952\u1CD0-\u1CFF\uA8E0-\uA8F1\u200B-\u200D]/
/** Vedic svara: a line under a low syllable (anudātta), a stroke over a falling one (svarita), two strokes over a long one. */
export type Svara = 'low' | 'fall' | 'long'
const SVARA: Record<string, Svara> = { '\u0952': 'low', '\u0951': 'fall', '\u1CDA': 'long' }
/** Letters, and the svara they carry. */
export type Piece = [string, Svara?]
export const unaccented = (t: string) => t.replace(/[\u0951\u0952\u1CD0-\u1CFF\uA8E0-\uA8F1]/g, '')

function deva(text: string, to: 'iast' | 'taml'): Piece[] {
  const t = text.normalize('NFC'), all: Piece[] = []
  // a svara sits on the vowel, which in Tamil letters cannot be parted from its consonant
  let out = '', sung = -1
  const put = (x: string, vowel = true) => { if (vowel) sung = all.length; all.push([x]) }
  const after = (i: number) => { while (i < t.length && ACCENTS.test(t[i])) i++; return t[i] ?? ' ' }
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (ACCENTS.test(c)) { if (SVARA[c] && sung >= 0) all[sung][1] = SVARA[c]; continue }
    out = ''
    const cons = C[c]
    if (cons) {
      let j = i + 1
      while (j < t.length && ACCENTS.test(t[j])) j++
      const n = t[j] ?? ''
      const sign = n && n !== ' ' ? SIGNS.indexOf(n) : -1
      const virama = n === '्'
      if (to === 'iast') { put(cons[0], false); if (!virama) put(sign > 0 ? V_IAST[sign] : 'a') } else {
        // Tamil writes ந at the start of a word and before த; ன elsewhere.
        const start = !i || /[\sऽ]/.test(t[i - 1])
        const base = c === 'न' && !start && !(virama && /[तथदध]/.test(t[j + 1] ?? '')) ? 'ன' : cons[1]
        const sup = cons[2] ?? ''
        const s = virama ? '்' : sign > 0 ? S_TAML[sign] : ''
        // the mark follows the first vowel sign, before any following letter: க்³ரு
        put(s.length > 1 && s[0] === '்' ? base + '்' + sup + s.slice(1) : base + s + sup, !virama)
      }
      if (virama || sign > 0) { for (const a of t.slice(i + 1, j)) if (SVARA[a] && sung >= 0) all[sung][1] = SVARA[a]; i = j }
      continue
    }
    const v = V.indexOf(c)
    if (v >= 0) { put(to === 'iast' ? V_IAST[v] : V_TAML[v]); continue }
    if (c === 'ं' || c === 'ँ') {
      if (to === 'iast') out += c === 'ं' ? 'ṃ' : 'm̐'
      else out += NASAL.find(([k]) => k.includes(after(i + 1)))?.[1] ?? 'ம்'
    } else if (c === 'ꣳ') out += to === 'iast' ? 'gṃ' : 'க்³ம்'      // the Taittirīya way of saying ṃ before r, ś, ṣ, s and h
    else if (c === 'ः') out += to === 'iast' ? 'ḥ' : ':'
    else if (c === 'ऽ') out += '’'
    else if (c === 'ॐ') out += to === 'iast' ? 'oṃ' : 'ஓம்'
    else out += c
    put(out, false)
  }
  return all
}

const TV: Record<string, string> = { அ: 'a', ஆ: 'ā', இ: 'i', ஈ: 'ī', உ: 'u', ஊ: 'ū', எ: 'e', ஏ: 'ē', ஐ: 'ai', ஒ: 'o', ஓ: 'ō', ஔ: 'au' }
const TS: Record<string, string> = { 'ா': 'ā', 'ி': 'i', 'ீ': 'ī', 'ு': 'u', 'ூ': 'ū', 'ெ': 'e', 'ே': 'ē', 'ை': 'ai', 'ொ': 'o', 'ோ': 'ō', 'ௌ': 'au' }
const TC: Record<string, string> = {
  க: 'k', ங: 'ṅ', ச: 'c', ஞ: 'ñ', ட: 'ṭ', ண: 'ṇ', த: 't', ந: 'n', ப: 'p', ம: 'm', ய: 'y', ர: 'r', ல: 'l', வ: 'v',
  ழ: 'ḻ', ள: 'ḷ', ற: 'ṟ', ன: 'ṉ', ஜ: 'j', ஶ: 'ś', ஷ: 'ṣ', ஸ: 's', ஹ: 'h',
}
function tamil(text: string): string {
  const t = text.normalize('NFC')
  let out = ''
  for (let i = 0; i < t.length; i++) {
    const c = TC[t[i]]
    if (c) {
      const n = t[i + 1] ?? ''
      if (n === '்') { out += c; i++ } else if (TS[n]) { out += c + TS[n]; i++ } else out += c + 'a'
    } else out += TV[t[i]] ?? (t[i] === 'ஃ' ? 'ḵ' : t[i])
  }
  return out
}

// English letters as scholars write them, and the plain-keyboard spellings that cannot be mistaken for something else.
const PLAIN: [RegExp, string][] = [[/aa|A/g, 'ā'], [/ii|I/g, 'ī'], [/uu|U/g, 'ū'], [/Sh/g, 'ṣ'], [/sh/g, 'ś'], [/T/g, 'ṭ'], [/D/g, 'ḍ'], [/N/g, 'ṇ'], [/R/g, 'ṛ'], [/M|ṁ/g, 'ṃ'], [/H/g, 'ḥ'], [/['‘]/g, '’']]
const CONS = Object.entries(C).map(([d, [i]]): [string, string] => [i, d]).sort((a, b) => b[0].length - a[0].length)
const VOWELS = V_IAST.map((x, i): [string, number] => [x, i]).sort((a, b) => b[0].length - a[0].length)
/** Sanskrit typed in either Devanagari or English letters, as Devanagari. Letters it does not know are left as they are. */
export function toDeva(text: string): string {
  if (/[\u0900-\u097F]/.test(text)) return text.normalize('NFC')
  let t = text.normalize('NFC'), out = '', open = false       // open: a consonant still waiting for its vowel
  for (const [a, b] of PLAIN) t = t.replace(a, b)
  t = t.replace(/m\u0310/g, '\u0310').replace(/(^|\s)oṃ(?=\s|$)/g, '$1ॐ')
  while (t) {
    if (/^gṃ/.test(t)) { out += (open ? '्' : '') + 'ꣳ'; open = false; t = t.slice(2); continue }
    const v = VOWELS.find(([x]) => t.startsWith(x)), c = v ? undefined : CONS.find(([x]) => t.startsWith(x))
    if (v) { out += open ? SIGNS[v[1]].trim() : V[v[1]]; open = false; t = t.slice(v[0].length); continue }
    if (open) out += '्'
    open = !!c
    out += c ? c[1] : ({ ṃ: 'ं', ḥ: 'ः', '’': 'ऽ', '\u0310': 'ँ' }[t[0]] ?? t[0])
    t = t.slice(c ? c[0].length : 1)
  }
  return out + (open ? '्' : '')
}

export const scriptsFor = (lang: Lang): Script[] => (lang === 'ta' ? ['taml', 'iast'] : ['deva', 'iast', 'taml'])
export const SCRIPT_NAMES: Record<Script, string> = { deva: 'देवनागरी', iast: 'English', taml: 'தமிழ்' }

export function show(text: string, lang: Lang, script: Script): string {
  if (lang === 'ta') return script === 'iast' ? tamil(text) : text
  return script === 'deva' ? text : deva(text, script).map(([x]) => x).join('')
}
/** The same, with the svara each vowel carries; runs without one are joined. Devanagari has its own marks. */
export function sung(text: string, lang: Lang, script: Script): Piece[] {
  if (lang === 'ta' || script === 'deva' || unaccented(text) === text) return [[show(text, lang, script)]]
  return deva(text, script).reduce<Piece[]>((all, p) => { const last = all.at(-1); if (last && !last[1] && !p[1]) last[0] += p[0]; else all.push([...p]); return all }, [])
}
