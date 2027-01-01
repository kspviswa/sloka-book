import { unaccented } from './translit'
import type { Book, Voices } from './types'

let ctx: AudioContext | undefined
export const context = () => (ctx ??= new AudioContext())

/** Decoded sound is large (about 4 MB a file), so a phone only holds the last few. The files themselves stay in the browser’s cache. */
const sprites = new Map<string, Promise<AudioBuffer>>(), HELD = 6
let current: AudioBufferSourceNode | undefined

const lists = new Map<string, Promise<void>>()
/** The list of spoken words is long, so it is fetched when the first word is opened. */
export function loadVoices(book: Book): Promise<void> {
  if (!book.voices || book.say) return Promise.resolve()
  const { url } = book.voices
  let p = lists.get(url)
  if (!p) {
    p = fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() }).then((v: Voices) => { book.say = v })
    p.catch(() => lists.delete(url))
    lists.set(url, p)
  }
  return p
}

/** Roots are written √पूज्, stems =पूजित and prefixes प्र-; all are spoken plainly. Endings such as -क्त are not spoken. */
const clipOf = (book: Book, text: string) => (text.startsWith('-') ? undefined : book.say?.clips[unaccented(text).replace(/[√=~-]/g, '')])
export const canSay = (book: Book, text: string) => !!clipOf(book, text)
export function hush() { try { current?.stop() } catch { /* already finished */ } current = undefined }

/** Speak one word or part. Resolves when it ends, or at once if there is no clip. */
export async function say(book: Book, text: string): Promise<void> {
  const c = context()
  void c.resume()                                   // must happen in the tap itself, before anything is fetched
  await loadVoices(book)
  const clip = clipOf(book, text)
  if (!clip) return
  const url = book.voices!.file(book.say!.f[clip[0]])
  if (!url) return
  let p = sprites.get(url)
  if (!p) {
    p = fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer() }).then((b) => c.decodeAudioData(b))
    p.catch(() => sprites.delete(url))
  }
  sprites.delete(url); sprites.set(url, p)          // most recent last
  while (sprites.size > HELD) sprites.delete(sprites.keys().next().value!)
  const buf = await p
  hush()
  const s = c.createBufferSource()
  s.buffer = buf
  s.connect(c.destination)
  current = s
  return new Promise((done) => { s.onended = () => done(); s.start(0, clip[1], clip[2] - clip[1] + 0.08) })
}
