import { ThemeSwitch } from './Theme'

const REPO = 'https://github.com/kspviswa/sloka-book', HOME = 'https://viswakumar.com'
export const GUIDE = `${REPO}/blob/main/CONTRIBUTING.md`

const GitHub = () => <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.49c-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" /></svg>

/** The same strip and foot as viswakumar.com, around the pages that are not a book. */
export const Masthead = () => (
  <nav className="mast" aria-label="Site">
    <span className="path"><a href={HOME}>~/viswa</a> / {location.hash.startsWith('#/credits') ? <><a href="#/">sloka-book</a> / credits</> : 'sloka-book'}</span>
    <span className="end-links"><a className="gh" href={REPO}><GitHub />GitHub</a><ThemeSwitch /></span>
  </nav>
)

export const Colophon = () => (
  <footer className="colophon">
    {/* the blessing with which a scribe closes a manuscript */}
    <p className="bless"><span className="deva" lang="sa">॥ शुभं भवतु ॥</span></p>
    <div>
      <p>Made by <a href={HOME}>Viswa Kumar</a></p>
      <ul><li><a href="#/credits">Credits and thanks</a></li><li><a className="gh" href={REPO}><GitHub />Source on GitHub</a></li></ul>
    </div>
  </footer>
)

const Out = ({ to, children }: { to: string; children: string }) => <a href={to}>{children}</a>

/** What this is, whom it owes, and how to help. */
export const About = () => (
  <div className="about">
    <section>
      <h2>What it does</h2>
      <div>
        <p><strong>Recite.</strong> The lines scroll in time with a chant, and each word fills with colour as it is sung. Turn the chant off to recite on your own and tap out your own pace, or keep a tambura playing behind you.</p>
        <p><strong>Make it yours.</strong> Swipe a line to hide it, repeat it, split its long words, or change them to match the version you learnt.</p>
        <p><strong>Understand.</strong> In the Workbench every line has its meaning in English. Tap a word to hear it, then open it piece by piece until you reach its root.</p>
        <p><strong>Read.</strong> Follow along in Devanagari, Tamil or English letters, or all three together.</p>
      </div>
    </section>
    <section>
      <h2>With thanks</h2>
      <div>
        <p>I only put this together. The hard work was done by people who shared theirs freely.</p>
        <p>The chant is <Out to="https://github.com/prathoshap/vagdhenu">Vāgdhenu</Out> by Prof. Prathosh A P, whose <Out to="https://prathosh.in/vagbodhini/">Vāgbodhinī</Out> also inspired this project. Single words are spoken by <Out to="https://huggingface.co/77ethers/alpa">Alpa</Out>, from 77ethers. Words open up by Pāṇini’s own rules, through <Out to="https://github.com/ambuda-org/vidyut">Vidyut</Out> by Ambuda and <Out to="https://ashtadhyayi.com">ashtadhyayi.com</Out> by Neelesh Bodas. Their meanings come from the <Out to="https://github.com/OliverHellwig/sanskrit">Digital Corpus of Sanskrit</Out> by Oliver Hellwig.</p>
        <p>Thank you, all of you. <a href="#/credits">Everyone else is on the credits page</a>.</p>
      </div>
    </section>
    <section>
      <h2>Help it grow</h2>
      <div>
        <p>The code and every book are <Out to={REPO}>on GitHub</Out>. If there is a sloka you would like to see here, <Out to={GUIDE}>add it with a pull request</Out>; the guide takes you through it. If you find a wrong syllable or meaning, please <Out to={`${REPO}/issues`}>tell me</Out>.</p>
      </div>
    </section>
  </div>
)
