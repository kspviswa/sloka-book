export type Lang = 'sa' | 'ta'
export type Script = 'deva' | 'iast' | 'taml'

/** A word as written in book.json. `ref` reuses a word already defined in the same book. */
export interface RawWord {
  ref?: string
  w?: string
  /** meaning */ g?: string
  /** how it is joined */ k?: 'sandhi' | 'samasa'
  /** parts: [text, meaning] */ p?: [string, string][]
  /** intermediate joins between the first part and the full word */ b?: string[]
  /** what happens at the join */ r?: string
}
export interface Word { w: string; g?: string; k?: 'sandhi' | 'samasa'; p?: [string, string][]; b?: string[]; r?: string }

/** `en` holds one translation per line. */
export interface RawVerse { n?: string; art?: string; en?: string[]; lines: RawWord[][] }
export interface RawBook {
  id: string; order?: number; lang: Lang; title: string; name: string; about?: string; metre?: string
  art?: string; source?: string; voice?: string; vedic?: boolean
  sections: { title?: string; art?: string; verses: RawVerse[] }[]
}

/** Written by tools/render.py */
export interface Timings {
  tonic?: number
  lines: { f: string; d: number; w: [number, number][] }[]
  say?: { f: string; clips: Record<string, [number, number]> }
}

export interface Line {
  i: number; words: Word[]; verse: Verse
  dur: number; times: [number, number][]
  audio?: string
  en?: string
}
export interface Verse { i: number; n?: string; art: string[]; section: string; first: number }
export interface Book {
  id: string; order: number; lang: Lang; title: string; name: string; about?: string; metre?: string
  source?: string; voice?: string; art: string[]; custom: boolean; vedic: boolean
  lines: Line[]; verses: Verse[]
  tonic?: number
  say?: { url: string; clips: Record<string, [number, number]> }
}
