import groups from '../credits.json'
import type { Book, Source } from './types'
import { Colophon, Masthead } from './Frame'

interface Item { name: string; by?: string; gave: string; licence?: string; url?: string }
interface Group { title: string; about?: string; items: Item[] }

const Name = ({ url, children }: { url?: string; children: string }) => url ? <a href={url} target="_blank" rel="noreferrer">{children}</a> : <>{children}</>

/** Where a book’s text and translation came from. Used in its About box and on the Credits page. */
export function Sources({ list }: { list: Source[] }) {
  return (
    <dl className="sources">{list.map((s) => (
      <div key={s.for}>
        <dt>{s.for}</dt>
        <dd><strong><Name url={s.url}>{s.title}</Name></strong>{s.by && <span>{s.by}</span>}{s.licence && <span className="lic">{s.licence}</span>}{s.note && <span className="hint">{s.note}</span>}</dd>
      </div>
    ))}</dl>
  )
}

export function Credits({ books }: { books: Book[] }) {
  return (
    <div className="paper"><Masthead /><main className="credits">
      <a className="round" href="#/" aria-label="All books"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></a>
      <h1>With <em>thanks</em></h1>
      <p className="lead">The slokas belong to everyone. This app only brings them together with the work of people who have shared their texts, voices, grammar and letters freely. Thank you.</p>
      <section>
        <h2>The books</h2>
        {books.filter((b) => b.sources.length).map((b) => (
          <article key={b.id}><h3><a href={`#/${encodeURIComponent(b.id)}`}><span className={b.lang === 'ta' ? 'taml' : 'deva'} lang={b.lang}>{b.title}</span>{b.name !== b.title && <span>{b.name}</span>}</a></h3><Sources list={b.sources} /></article>
        ))}
      </section>
      {(groups as Group[]).map((g) => (
        <section key={g.title}>
          <h2>{g.title}</h2>{g.about && <p className="hint">{g.about}</p>}
          <ul>{g.items.map((x) => <li key={x.name}><strong><Name url={x.url}>{x.name}</Name></strong>{x.by && <span>{x.by}</span>}<span>{x.gave}</span>{x.licence && <span className="lic">{x.licence}</span>}</li>)}</ul>
        </section>
      ))}
    </main><Colophon /></div>
  )
}
