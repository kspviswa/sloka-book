import type { Lang } from './types'
import { show } from './translit'

const LONG = /^(ā|ī|ū|ṝ|e|ē|ai|o|ō|au)$/
const TOKENS = /(ai|au|[aāiīuūṛṝeēoō]|ḷ(?![aāiīuūeēoō]))|([kgcjṭḍtdpb]h|[^\saāiīuūṛṝeēoō’])|(\s+)/g

/**
 * Length of each word in mātrās. Sanskrit: a syllable is long (2) when its vowel is long or
 * two consonants, anusvāra or visarga follow, even across a word break. Tamil: kuril 1, nedil 2,
 * a bare consonant adds half.
 */
export function wordMatras(words: string[], lang: Lang): number[] {
  const out = words.map(() => 0)
  const toks: { v?: string; c?: string; w: number }[] = []
  words.forEach((word, w) => {
    for (const m of show(word, lang, 'iast').toLowerCase().matchAll(TOKENS)) {
      if (m[1]) toks.push({ v: m[1], w })
      else if (m[2]) toks.push({ c: m[2], w })
    }
  })
  toks.forEach((t, i) => {
    if (!t.v) return
    let cons = 0, j = i + 1
    while (j < toks.length && toks[j].c) { cons++; j++ }
    const closed = toks[i + 1]?.c && /[ṃḥ]/.test(toks[i + 1].c!)
    const end = j >= toks.length
    if (lang === 'ta') {
      const long = LONG.test(t.v) && t.v !== 'e' && t.v !== 'o' && t.v !== 'ai'
      out[t.w] += (long ? 2 : 1) + 0.5 * Math.max(0, end ? cons : cons - 1)
    } else out[t.w] += LONG.test(t.v) || closed || cons > 1 || (end && cons > 0) ? 2 : 1
  })
  return out.map((m) => Math.max(m, 0.5))
}

/** Seconds per mātrā, close to the pace of the chant voice. */
export const MATRA = { sa: 0.21, ta: 0.26 }

/** Timings for a line that has no recording. The last 0.5 s is the breath at the line end. */
export function estimate(words: string[], lang: Lang, dur?: number): { dur: number; times: [number, number][] } {
  const m = wordMatras(words, lang)
  const total = m.reduce((a, b) => a + b, 0)
  const breath = dur ? Math.min(0.5, dur * 0.1) : 0.5
  const sung = dur ? dur - breath : total * MATRA[lang]
  let at = 0
  const times = m.map((x): [number, number] => { const s = at; at += (x / total) * sung; return [s, at] })
  return { dur: sung + breath, times }
}
