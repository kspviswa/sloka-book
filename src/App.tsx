import { useEffect, useRef, useState } from 'react'
import { exportBook, findArt, hiddenIds, importBook, library, parseText, removeBook, restoreBuiltIn, saveBook } from './books'
import type { Book, Lang } from './types'
import { Credits } from './Credits'
import { Reader } from './Reader'
import { Dialog } from './Dialog'
import { Beat, Colophon, Masthead } from './Frame'
import { Emblem, silk } from './Emblem'

const route = () => { const [id = '', mode = ''] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent); return { id, workbench: mode === 'workbench' } }

export function App() {
  const [{ id, workbench }, setRoute] = useState(route)
  const [books, setBooks] = useState(library)
  useEffect(() => {
    const f = () => { setRoute(route()); window.scrollTo(0, 0) }
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  const book = books.find((b) => b.id === id)
  useEffect(() => { document.title = book ? `${book.name} | Sloka Book` : id === 'credits' ? 'Credits | Sloka Book' : 'Sloka Book' }, [book, id])
  useEffect(() => { document.querySelector('meta[name=theme-color]')?.setAttribute('content', book ? '#2b0e17' : '#f4f1ea') }, [book])
  if (id === 'credits') return <Credits books={books} />
  return book ? <Reader key={book.id} book={book} workbench={workbench} /> : <Shelf books={books} reload={() => setBooks(library())} />
}

function Shelf({ books, reload }: { books: Book[]; reload: () => void }) {
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState<Book>()
  const hidden = hiddenIds().length
  const save = (b: Book) => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(exportBook(b.id), null, 2)], { type: 'application/json' }))
    a.download = `${b.name}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <div className="paper"><Masthead /><main className="shelf">
      <header><Emblem petals={16} /><h1>Sloka <em>Book</em></h1><p>Recite along, line by line. Open any word to its root.</p></header>
      <Beat />
      {books.length === 0 && <p className="empty">Your shelf is empty. Add a book, or bring back the ones that came with the app.</p>}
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
              <div className="under">
                <span>{b.verses.length} {b.verses.length === 1 ? 'verse' : 'verses'}{b.lines.some((l) => l.audio) ? ', with chant' : ''}</span>
                {b.custom && <button onClick={() => save(b)}>Save a copy</button>}
                <button onClick={() => setRemoving(b)} aria-label={`Remove ${b.name}`}>Remove</button>
              </div>
            </li>
          )
        })}
        <li><button className="cover add" onClick={() => setAdding(true)}><svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" /></svg>Add a book</button></li>
      </ul>
      {hidden > 0 && <button className="plain" onClick={() => { restoreBuiltIn(); reload() }}>Bring back removed books ({hidden})</button>}
      {adding && <AddBook onClose={() => setAdding(false)} onAdded={() => { setAdding(false); reload() }} />}
      {removing && (
        <Dialog title={`Remove ${removing.name}?`} onClose={() => setRemoving(undefined)}>
          <p>{removing.custom ? 'This book is stored only in this browser. Removing it deletes it for good, so save a copy first if you want to keep it.' : 'You can bring it back later from the bottom of the shelf.'}</p>
          <div className="actions">
            <button className="gold-btn" onClick={() => { removeBook(removing); setRemoving(undefined); reload() }}>Remove</button>
            <button className="plain" onClick={() => setRemoving(undefined)}>Keep it</button>
          </div>
        </Dialog>
      )}
    </main><Colophon /></div>
  )
}

function AddBook({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [name, setName] = useState(''), [lang, setLang] = useState<Lang>('sa'), [text, setText] = useState(''), [err, setErr] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const attempt = (f: () => void) => {
    try { f(); onAdded() } catch (e) { setErr(e instanceof DOMException ? 'This browser’s storage is full or turned off, so the book was not saved.' : (e as Error).message) }
  }
  const add = () => attempt(() => {
    const want = lang === 'sa' ? /[\u0900-\u097F]/ : /[\u0B80-\u0BFF]/
    if (!want.test(text)) throw new Error(lang === 'sa' ? 'Paste the Sanskrit text in Devanagari.' : 'Paste the Tamil text in Tamil script.')
    saveBook(parseText(name.trim(), lang, text))
  })
  return (
    <Dialog title="Add a book" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); add() }}>
        <label>Name<input value={name} onChange={(e) => setName(e.target.value)} required autoFocus /></label>
        <fieldset><legend>Language</legend>
          <label><input type="radio" checked={lang === 'sa'} onChange={() => setLang('sa')} /> Sanskrit</label>
          <label><input type="radio" checked={lang === 'ta'} onChange={() => setLang('ta')} /> Tamil</label>
        </fieldset>
        <label>Text<textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} required lang={lang}
          placeholder={lang === 'sa' ? 'शान्ताकारं भुजगशयनं …' : 'சீதக் களபச் செந்தாமரைப் பூம் …'} /></label>
        <p className="hint">Start a new line for each line you recite. Leave a blank line, or use ॥, between verses. Books you add scroll silently for now.</p>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="actions">
          <button className="gold-btn" type="submit">Add book</button>
          <button className="plain" type="button" onClick={() => file.current?.click()}>Open a saved copy</button>
        </div>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { const s = await f.text(); attempt(() => saveBook(importBook(s))) } }} />
      </form>
    </Dialog>
  )
}

