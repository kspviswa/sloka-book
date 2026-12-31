/** A lotus drawn in gold thread, with one petal for every verse, so each book carries its own. */
export function Emblem({ petals, className = '' }: { petals: number; className?: string }) {
  const n = Math.max(5, Math.min(petals, 36)), half = Math.min(20, 170 / n)
  const petal = (r0: number, r1: number, w: number) => `M0 ${-r0}C${w} ${-(r0 + (r1 - r0) * .35)} ${w * .8} ${-(r0 + (r1 - r0) * .75)} 0 ${-r1}C${-w * .8} ${-(r0 + (r1 - r0) * .75)} ${-w} ${-(r0 + (r1 - r0) * .35)} 0 ${-r0}Z`
  const ring = (d: string, k = 0) => Array.from({ length: n }, (_, i) => <path key={i} d={d} transform={`rotate(${(360 / n) * (i + k)})`} />)
  return (
    <svg className={`emblem ${className}`} viewBox="-100 -100 200 200" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <g opacity=".55">{ring(petal(36, 90, half), .5)}</g>
      {ring(petal(28, 74, half * .92))}
      <circle r="28" /><circle r="23" strokeWidth=".8" />
      {Array.from({ length: n }, (_, i) => <circle key={i} r="1.5" cy="-15" fill="currentColor" stroke="none" transform={`rotate(${(360 / n) * i})`} />)}
      <circle r="4" fill="currentColor" stroke="none" />
      {Array.from({ length: n }, (_, i) => <circle key={i} r="1.7" cy="-96" fill="currentColor" stroke="none" transform={`rotate(${(360 / n) * i})`} />)}
    </svg>
  )
}
/** Silk colours for a cover, picked from the book’s id so a book always keeps its own. */
export const silk = (id: string) => `silk-${[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 186) % 5}`
