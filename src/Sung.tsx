import { sung } from './translit'
import type { Lang, Script } from './types'

/** Text in any script, with its Vedic svara marks. Few fonts can place them on English or Tamil letters, so there style.css draws them. */
export const Sung = ({ text, lang, script }: { text: string; lang: Lang; script: Script }) =>
  <>{sung(text, lang, script).map(([x, s], i) => (s ? <span key={i} className={`svara ${s}`}>{x}</span> : x))}</>
