import { useState } from 'react'

/** State remembered in this browser. */
export function useSaved<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, set] = useState<T>(() => { try { const s = localStorage.getItem(`sloka.${key}`); return s === null ? initial : JSON.parse(s) } catch { return initial } })
  return [v, (x) => { set(x); try { localStorage.setItem(`sloka.${key}`, JSON.stringify(x)) } catch { /* storage is off; keep for this visit */ } }]
}
