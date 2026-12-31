const REPO = 'https://github.com/kspviswa/sloka-book', HOME = 'https://viswakumar.com'

const GitHub = () => <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.49c-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" /></svg>

/** The same strip and foot as viswakumar.com, around the pages that are not a book. */
export const Masthead = () => (
  <nav className="mast" aria-label="Site">
    <span className="path"><a href={HOME}>~/viswa</a> / {location.hash.startsWith('#/credits') ? <><a href="#/">sloka-book</a> / credits</> : 'sloka-book'}</span>
    <a className="gh" href={REPO}><GitHub />GitHub</a>
  </nav>
)

export const Colophon = () => (
  <footer className="colophon">
    {/* the blessing with which a scribe closes a manuscript */}
    <p className="bless"><span className="deva" lang="sa">॥ शुभं भवतु ॥</span><span>May it be auspicious</span></p>
    <div>
      <p>Made by <a href={HOME}>Viswa Kumar</a></p>
      <ul><li><a href="#/credits">Credits and thanks</a></li><li><a className="gh" href={REPO}><GitHub />Source on GitHub</a></li></ul>
    </div>
  </footer>
)

/** How prosody writes a line down: ऽ is a long syllable, । a short one. This is the first half of the verse many recitations open with. */
export const Beat = () => (
  <p className="beat">
    <span className="marks deva" aria-hidden="true">{[...'ऽऽ।।।ऽऽऽ', ' ', ...'।।ऽऽ।ऽ।ऽ'].map((m, i) => <i key={i}>{m}</i>)}</span>
    <span className="cap">Long and short beats of <span lang="sa-Latn">śuklāmbaradharaṃ viṣṇuṃ śaśivarṇaṃ caturbhujam</span></span>
  </p>
)
