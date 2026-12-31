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

function deva(text: string, to: 'iast' | 'taml'): string {
  const t = text.normalize('NFC')
  let out = ''
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (ACCENTS.test(c)) continue
    const cons = C[c]
    if (cons) {
      let j = i + 1
      while (j < t.length && ACCENTS.test(t[j])) j++
      const n = t[j] ?? ''
      const sign = n && n !== ' ' ? SIGNS.indexOf(n) : -1
      const virama = n === '्'
      if (to === 'iast') out += cons[0] + (virama ? '' : sign > 0 ? V_IAST[sign] : 'a')
      else {
        // Tamil writes ந at the start of a word and before த; ன elsewhere.
        const start = !i || /[\sऽ]/.test(t[i - 1])
        const base = c === 'न' && !start && !(virama && /[तथदध]/.test(t[j + 1] ?? '')) ? 'ன' : cons[1]
        const sup = cons[2] ?? ''
        const s = virama ? '்' : sign > 0 ? S_TAML[sign] : ''
        // the mark follows the first vowel sign, before any following letter: க்³ரு
        out += s.length > 1 && s[0] === '்' ? base + '்' + sup + s.slice(1) : base + s + sup
      }
      if (virama || sign > 0) i = j
      continue
    }
    const v = V.indexOf(c)
    if (v >= 0) out += to === 'iast' ? V_IAST[v] : V_TAML[v]
    else if (c === 'ं' || c === 'ँ') {
      if (to === 'iast') out += c === 'ं' ? 'ṃ' : 'm̐'
      else out += NASAL.find(([k]) => k.includes(t[i + 1] ?? ' '))?.[1] ?? 'ம்'
    } else if (c === 'ः') out += to === 'iast' ? 'ḥ' : '꞉'
    else if (c === 'ऽ') out += '’'
    else if (c === 'ॐ') out += to === 'iast' ? 'oṃ' : 'ஓம்'
    else out += c
  }
  return out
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

export const scriptsFor = (lang: Lang): Script[] => (lang === 'ta' ? ['taml', 'iast'] : ['deva', 'iast', 'taml'])
export const SCRIPT_NAMES: Record<Script, string> = { deva: 'देवनागरी', iast: 'English', taml: 'தமிழ்' }

export function show(text: string, lang: Lang, script: Script): string {
  if (lang === 'ta') return script === 'iast' ? tamil(text) : text
  return script === 'deva' ? text : deva(text, script)
}
