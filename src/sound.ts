import type { Book } from './types'

let ctx: AudioContext | undefined
export const context = () => (ctx ??= new AudioContext())

const sprites = new Map<string, Promise<AudioBuffer>>()
let current: AudioBufferSourceNode | undefined

/** Roots are written √पूज्, stems =पूजित and prefixes प्र-; all are spoken plainly. Endings such as -क्त are not spoken. */
const clipOf = (book: Book, text: string) => (text.startsWith('-') ? undefined : book.say?.clips[text.replace(/[√=~-]/g, '')])
export const canSay = (book: Book, text: string) => !!clipOf(book, text)
export function hush() { try { current?.stop() } catch { /* already finished */ } current = undefined }

/** Speak one word or part. Resolves when it ends, or at once if there is no clip. */
export async function say(book: Book, text: string): Promise<void> {
  const clip = clipOf(book, text)
  if (!clip) return
  const c = context()
  void c.resume()
  const url = book.say!.urls[clip[0]]
  let p = sprites.get(url)
  if (!p) {
    p = fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer() }).then((b) => c.decodeAudioData(b))
    p.catch(() => sprites.delete(url))
    sprites.set(url, p)
  }
  const buf = await p
  hush()
  const s = c.createBufferSource()
  s.buffer = buf
  s.connect(c.destination)
  current = s
  return new Promise((done) => { s.onended = () => done(); s.start(0, clip[1], clip[2] - clip[1] + 0.08) })
}
