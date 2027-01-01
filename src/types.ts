export type Lang = 'sa' | 'ta'
export type Script = 'deva' | 'iast' | 'taml'

/** A word as written in book.json. `ref` reuses a word already defined in the same book. */
export interface RawWord {
  ref?: string
  w?: string
  /** meaning */ g?: string
}
export interface Word { w: string; g?: string; /** put there by the reader */ mine?: true; /** the longer word this is a piece of */ of?: Word; /** how it is written when it stands alone, विष्णोः for the विष्णोर् that is sung */ as?: string }

/** Where something came from, and whom to thank. `for` says what it gave: text, translation, voice. */
export interface Source { for: string; title: string; by?: string; url?: string; licence?: string; note?: string }

/** `en` holds one translation per line. */
export interface RawVerse { n?: string; /** only when it differs from the book’s; a list gives one per line, null meaning the book’s own */ metre?: string | (string | null)[]; art?: string; en?: string[]; lines: RawWord[][] }
export interface RawBook {
  id: string; order?: number; lang: Lang; title: string; name: string; about?: string; metre?: string
  art?: string; /** shown under this book’s pictures */ artCredit?: string; sources?: Source[]; vedic?: boolean
  sections: { title?: string; art?: string; verses: RawVerse[] }[]
}

/** Written by tools/render.py */
export interface Timings {
  tonic?: number
  lines: { f: string; d: number; w: [number, number][] }[]
}
/** voices.json: files, and for each word its file number, start and end */
export interface Voices { f: string[]; clips: Record<string, [number, number, number]> }

export interface Line {
  i: number; words: Word[]; verse: Verse
  dur: number; times: [number, number][]
  audio?: string
  en?: string
}
export interface Verse { i: number; n?: string; art: string[]; section: string; first: number }
export interface Book {
  id: string; order: number; lang: Lang; title: string; name: string; about?: string; metre?: string
  sources: Source[]; art: string[]; artCredit?: string; vedic: boolean
  lines: Line[]; verses: Verse[]
  tonic?: number
  /** single words, once fetched */ say?: Voices
  voices?: { url: string; file: (f: string) => string | undefined }
  /** where tools/lexicon.py’s breakdown of every word lives */ words?: string
  /** where the member words of its long words live */ samasa?: string
}
