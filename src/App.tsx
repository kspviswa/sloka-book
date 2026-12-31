import { useEffect, useState } from 'react'
import { findArt, library } from './books'
import type { Book } from './types'
import { Credits } from './Credits'
import { Reader } from './Reader'
import { About, Colophon, GUIDE, Masthead } from './Frame'
import { Emblem, silk } from './Emblem'

const route = () => { const [id = '', mode = ''] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent); return { id, workbench: mode === 'workbench' } }

const books = library()

export function App() {
  const [{ id, workbench }, setRoute] = useState(route)
  useEffect(() => {
    const f = () => { setRoute(route()); window.scrollTo(0, 0) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  const book = books.find((b) => b.id === id)
  useEffect(() => { document.title = book ? `${book.name} | Sloka Book` : id === 'credits' ? 'Credits | Sloka Book' : 'Sloka Book' }, [book, id])
  if (id === 'credits') return <Credits books={books} />
  return book ? <Reader key={book.id} book={book} workbench={workbench} /> : <Shelf books={books} />
}

function Shelf({ books }: { books: Book[] }) {
  return (
    <div className="paper"><Masthead /><main className="shelf">
      <header><Emblem petals={16} /><h1>Sloka <em>Book</em></h1><p>Slokas you can recite along with, and understand down to the root of every word. Made by <a href="https://viswakumar.com">Viswa Kumar</a>.</p></header>
      <ul className="books">
        {books.map((b) => {
          const img = findArt(b.id, b.art), f = b.lang === 'ta' ? 'taml' : 'deva'
          return (
            <li key={b.id}>
              <a className={`cover ${silk(b.id)}`} href={`#/${encodeURIComponent(b.id)}`}>
                {img ? <img src={img} alt="" /> : <Emblem petals={b.verses.length} />}
                <span className={`t ${f}`} lang={b.lang}>{b.title}</span>
                {b.name !== b.title && <span className="n">{b.name}</span>}
              </a>
              <p className="under">{b.verses.length} {b.verses.length === 1 ? 'verse' : 'verses'}{b.lines.some((l) => l.audio) ? ', with chant' : ''}</p>
            </li>
          )
        })}
        <li><a className="cover add" href={GUIDE}><span>Is your sloka missing?</span><span className="how">Add it on GitHub</span></a></li>
      </ul>
      <About />
    </main><Colophon /></div>
  )
}
