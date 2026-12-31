import { useEffect } from 'react'
import { useSaved } from './settings'
import { noteName, Tambura } from './tambura'
import type { Book } from './types'

const tambura = new Tambura()

export function TamburaControl({ book }: { book: Book }) {
  const [on, setOn] = useSaved(book.vedic ? 'tambura.vedic' : 'tambura', false)
  const [vol, setVol] = useSaved('tambura.volume', 0.5)
  const [shift, setShift] = useSaved(`tambura.shift.${book.id}`, 0)
  const sa = (book.tonic ?? 138.6) * 2 ** (shift / 12)
  useEffect(() => { tambura.setVolume(vol) }, [vol])
  useEffect(() => {
    if (!on) return
    const go = () => tambura.start(sa)
    // After a fresh page load, browsers hold back sound until the first tap.
    if (navigator.userActivation?.hasBeenActive ?? true) go()
    else addEventListener('click', go, { once: true })
    return () => { removeEventListener('click', go); tambura.stop() }
  }, [on, sa])
  return (
    <div className="tambura">
      <button role="switch" aria-checked={on} onClick={() => setOn(!on)}><span className="track" aria-hidden="true" />Tambura</button>
      {on && <>
        <label>Volume<input type="range" min={0.05} max={1} step={0.05} value={vol} onChange={(e) => setVol(+e.target.value)} /></label>
        <span className="pitch"><button onClick={() => setShift(shift - 1)} disabled={shift <= -7} aria-label="Lower the tambura">−</button>
          <output aria-label="Tambura pitch">{noteName(sa)}</output>
          <button onClick={() => setShift(shift + 1)} disabled={shift >= 7} aria-label="Raise the tambura">+</button></span>
      </>}
    </div>
  )
}
