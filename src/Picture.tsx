import { useEffect, useState } from 'react'
import { artByLine } from './books'
import { Emblem } from './Emblem'
import type { Book } from './types'

const cache = new WeakMap<Book, (string | undefined)[]>()
/** The picture for every line of a book; undefined where none has been added. */
export function pictures(book: Book) {
  let p = cache.get(book)
  if (!p) cache.set(book, p = artByLine(book))
  return p
}

/** Beside the chant: follows the line, and changes only once the next picture is ready to be seen. */
export function Easel({ book, line }: { book: Book; line: number }) {
  const all = pictures(book), src = all[line]
  const [on, setOn] = useState<{ now?: string; was?: string }>({ now: src })
  useEffect(() => {
    if (src === on.now) return
    let live = true
    const show = () => { if (live) setOn((x) => ({ now: src, was: x.now })) }
    if (!src) show()
    else { const im = new Image(); im.src = src; im.decode().then(show, show) }
    return () => { live = false }
  }, [src, on.now])
  // have the next one waiting
  useEffect(() => { const next = all.slice(line + 1).find((x) => x && x !== src); if (next) new Image().src = next }, [all, line, src])
  return (
    <figure className="art">
      {on.was && on.was !== on.now && <img key={`was ${on.was}`} className="leaving" src={on.was} alt="" />}
      {on.now ? <img key={on.now} src={on.now} alt={`Picture for line ${line + 1}`} /> : <Emblem petals={book.verses.length} />}
      {on.now && book.artCredit && <figcaption>{book.artCredit}</figcaption>}
    </figure>
  )
}

/** Above a verse in the Workbench, only where a new picture begins. */
export function VerseArt({ book, first, last }: { book: Book; first: number; last: number }) {
  const all = pictures(book), fresh = all.slice(first, last + 1).filter((x, k, a) => x && x !== (k ? a[k - 1] : all[first - 1]))
  return fresh.length ? <figure className="art"><div>{fresh.map((x) => <img key={x} src={x} loading="lazy" alt="" />)}</div>{book.artCredit && <figcaption>{book.artCredit}</figcaption>}</figure> : null
}
