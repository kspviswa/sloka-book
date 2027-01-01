import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Sources } from './Credits'
import { Dialog } from './Dialog'
import { Player, type Rate } from './player'
import { Recital } from './Recital'
import { useSaved } from './settings'
import { ThemeSwitch } from './Theme'
import { Sung } from './Sung'
import { SCRIPT_NAMES, scriptsFor } from './translit'
import type { Book, Script, Verse } from './types'
import { Workbench } from './Workbench'

export function Reader({ book, workbench }: { book: Book; workbench: boolean }) {
  const player = useMemo(() => new Player(book), [book])
  const v = useSyncExternalStore(player.subscribe, player.get)
  const all = scriptsFor(book.lang)
  const [picked, setPicked] = useSaved<Script[]>(`scripts.${book.lang}`, all.slice(0, 2))
  const scripts = all.filter((s) => picked.includes(s))
  if (!scripts.length) scripts.push(all[0])
  const [panel, setPanel] = useState<'verses' | 'about'>()
  const verse = player.lines[v.line].verse

  useEffect(() => () => player.destroy(), [player])
  // Changing mode stops the sound but keeps your place.
  useEffect(() => () => player.pause(), [player, workbench])

  const base = `#/${encodeURIComponent(book.id)}`
  const Mode = workbench ? Workbench : Recital
  return (
    <main className={`reader ${workbench ? 'bench' : 'recital'}`}>
      <header>
        <a className="round" href="#/" aria-label="All books"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></a>
        <h1>{book.name}</h1>
        <nav className="modes" aria-label="Mode">
          <a href={base} aria-current={workbench ? undefined : 'page'}>Recital</a>
          <a href={`${base}/workbench`} aria-current={workbench ? 'page' : undefined}>Workbench</a>
        </nav>
        <div className="scripts" role="group" aria-label="Scripts shown">
          {all.map((s) => (
            <button key={s} aria-pressed={scripts.includes(s)} className={s} aria-label={SCRIPT_NAMES[s]} title={SCRIPT_NAMES[s]}
              onClick={() => { const n = scripts.includes(s) ? scripts.filter((x) => x !== s) : [...scripts, s]; if (n.length) setPicked(n) }}>{{ deva: 'अ', iast: 'ā', taml: 'அ' }[s]}</button>
          ))}
        </div>
        <ThemeSwitch />
      </header>
      <Mode book={book} player={player} v={v} scripts={scripts} busy={!!panel}
        openVerses={() => { player.pause(); setPanel('verses') }} openAbout={() => { player.pause(); setPanel('about') }} />

      {panel === 'verses' && (
        <Dialog title="Go to a verse" onClose={() => setPanel(undefined)}>
          <ol className="verses">{book.verses.map((x) => (
            <li key={x.i}>{(x.i === 0 || book.verses[x.i - 1].section !== x.section) && x.section && <h3>{x.section}</h3>}
              <button aria-current={x.i === verse.i} onClick={() => { player.seek(x.first); setPanel(undefined) }}>
                <span>{x.n ?? x.i + 1}</span><span className={scripts[0]}><Sung text={player.lines[x.first].words.map((w) => w.w).join(' ')} lang={book.lang} script={scripts[0]} /></span></button></li>
          ))}</ol>
        </Dialog>
      )}
      {panel === 'about' && (
        <Dialog title={book.name} onClose={() => setPanel(undefined)}>
          {book.about && <p>{book.about}</p>}
          {book.metre && <p>{book.metre.includes(',') ? 'Metres' : 'Metre'}: {book.metre}.</p>}
          {!book.lines.some((l) => l.audio) && <p>{book.voices ? 'The lines scroll without a voice. Single words are spoken by Alpa, a computer voice, without svara.' : 'This book scrolls without a voice.'} {book.tonic ? 'The pace is taken from its chant.' : 'The pace is worked out from long and short syllables.'}</p>}
          {book.vedic && <p>Svara marks: a line under a syllable is anudātta, sung low. A stroke above is svarita, falling from high. A syllable with no mark keeps the level tone. When you split a word, its pieces are shown without marks, because the svara belongs to the joined text. Learn the chanting from a teacher; the marks are only a reminder.</p>}
          {book.sources.length > 0 && <Sources list={book.sources} />}
          {book.lines.some((l) => l.audio) && <p>The chant is a computer voice, Vāgdhenu by Prof. Prathosh A P. Single words are spoken by Alpa.</p>}
          {book.words && <p>Words are split by Pāṇini’s rules, with Vidyut by Ambuda. Every split the rules allow is shown, and not all of them suit the verse. Dictionary meanings are from the Digital Corpus of Sanskrit by Oliver Hellwig (CC BY 4.0), shortened.</p>}
          <p><a href="#/credits">All credits and thanks</a></p>
          <p>Made by <a href="https://viswakumar.com">Viswa Kumar</a>. The <a href="https://github.com/kspviswa/sloka-book">source is on GitHub</a>.</p>
        </Dialog>
      )}
    </main>
  )
}

/** Verse numbers can start again in each section, so the section is named too. */
export const placeOf = (book: Book, v: Verse) => (v.section && book.verses.some((x) => x.section !== v.section) ? `${v.section}, verse ${v.n ?? v.i + 1}` : `Verse ${v.n ?? v.i + 1} of ${book.verses.length}`)

/** How far through the text, as a thread of gold along the top of the controls. */
export function Progress({ at, label }: { at: number; label: string }) {
  return <div className="progress"><span style={{ transform: `scaleX(${Math.min(1, at)})` }} /><p>{label}</p></div>
}

export function Speed(player: Player) {
  const [saved, setRate] = useSaved<Rate>('rate', 1)
  const rate = saved === 'mine' && !player.hasPace ? 1 : saved
  return { rate, setRate, control: <label>Speed<select value={rate} onChange={(e) => setRate(e.target.value === 'mine' ? 'mine' : +e.target.value)}>{player.hasPace && <option value="mine">My pace</option>}{[0.6, 0.7, 0.8, 0.9, 1, 1.15, 1.3, 1.5].map((r) => <option key={r} value={r}>{r}×</option>)}</select></label> }
}

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d={d} fill="currentColor" /></svg>

export function Transport({ playing, toggle, back, next, unit }: { playing: boolean; toggle: () => void; back?: () => void; next?: () => void; unit: string }) {
  return (
    <div className="transport">
      <button onClick={back} disabled={!back} aria-label={`Previous ${unit}`}><Icon d="M18 5v14l-9-7zM6 5h2v14H6z" /></button>
      <button className="play" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}><Icon d={playing ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 4.5v15l12-7.5z'} /></button>
      <button onClick={next} disabled={!next} aria-label={`Next ${unit}`}><Icon d="M6 5v14l9-7zM16 5h2v14h-2z" /></button>
    </div>
  )
}

/** Space plays, arrows move. Ignored while a control or dialog has the keyboard. */
export function useKeys(on: boolean, space: () => void, back?: () => void, next?: () => void) {
  useEffect(() => {
    if (!on) return
    const f = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea,select,button,a,dialog')) return
      const act = e.key === ' ' ? space : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? back : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? next : undefined
      if (act) { e.preventDefault(); act() }
    }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  })
}

/** Ink state of a word: cut, being inked, or inked. */
export function ink(times: [number, number], t: number): { className: string; style?: React.CSSProperties } {
  const [a, b] = times
  if (t >= b) return { className: 'w inked' }
  if (t < a) return { className: 'w' }
  return { className: 'w inking', style: { '--p': `${Math.round((100 * (t - a)) / (b - a))}%` } as React.CSSProperties }
}
export interface ModeProps { book: Book; player: Player; v: Player['view']; scripts: Script[]; busy: boolean; openVerses: () => void; openAbout: () => void }
