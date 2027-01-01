import { keyOf } from './lexicon'
import { sameSounds, saidOf, units, voiceless, type Said } from './mine'
import { show } from './translit'
import type { Book, Word } from './types'

/** The member words of each long word, from books/<id>/samasa.txt. */
export type Members = Map<string, string[]>
export const readMembers = (text: string): Members => new Map(text.split('\n').filter((x) => x.includes(' = ')).map((x) => {
  const [w, m] = x.split(' = ')
  return [keyOf(w.trim()), m.split('+').map((y) => y.trim())]
}))

const files = new Map<string, Promise<Members>>()
export function samasa(book: Book): Promise<Members> | undefined {
  if (!book.samasa) return
  let p = files.get(book.samasa)
  if (!p) {
    p = fetch(book.samasa).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.text() }).then(readMembers)
    p.catch(() => files.delete(book.samasa!))
    files.set(book.samasa, p)
  }
  return p
}

/** How many letters differ between two spellings. */
function apart(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]
}

/** Cut a word where its members meet: what the chant sings for each, and the member as it stands alone.
    Sandhi melts the ends together, so the cut goes where the pieces sound most like the members. */
export function cutInto(word: string, members: string[]): Said[] | undefined {
  const u = units(word), n = u.length, roman = (w: string) => show(w, 'sa', 'iast').toLowerCase()
  const want = members.map(roman)
  let best: ({ cost: number; cuts: number[] } | undefined)[] = [{ cost: 0, cuts: [0] }]
  for (const m of want) {
    const next: typeof best = []
    best.forEach((b, from) => {
      if (b) for (let to = from + 1; to <= n; to++) {
        const piece = u.slice(from, to).join('')
        if (voiceless(piece)) continue                      // cannot be sung alone
        const cost = b.cost + apart(roman(piece), m)
        if (!next[to] || cost < next[to]!.cost) next[to] = { cost, cuts: [...b.cuts, to] }
      }
    })
    best = next
  }
  // Svara belongs to the joined text: the sung piece keeps its marks, the member standing alone has none.
  return best[n]?.cuts.slice(1).map((to, i, all): Said => { const sung = u.slice(all[i - 1] ?? 0, to).join(''); return sung === members[i] ? sung : [sung, members[i]] })
}

/** The line after word `i` is tapped: a long word opens into its members, a piece of one joins up again. Nothing if it is a single word. */
export function tapWord(words: Word[], i: number, known: Members): Said[] | undefined {
  const said = words.map(saidOf), w = words[i]
  if (w.of) {
    // the same long word may stand twice in a row, so the pieces are counted off from the first
    let a = i
    while (a > 0 && words[a - 1].of === w.of) a--
    for (let b = a + 1; b <= words.length; b++) if (sameSounds(words.slice(a, b).map((x) => x.w), [w.of.w])) {
      if (i < b) return [...said.slice(0, a), w.of.w, ...said.slice(b)]
      a = b
    }
    return
  }
  const m = !w.mine && !w.as && known.get(keyOf(w.w)), cut = m ? cutInto(w.w, m) : undefined
  return cut && [...said.slice(0, i), ...cut, ...said.slice(i + 1)]
}
