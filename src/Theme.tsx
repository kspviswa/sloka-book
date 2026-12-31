import { useSyncExternalStore } from 'react'

// index.html sets data-theme before the first paint: the reader's own choice, or else the device's setting.
const root = document.documentElement, KEY = 'sloka.theme', subs = new Set<() => void>()
const now = () => (root.dataset.theme === 'dark' ? 'dark' : 'light')
const apply = (t: string) => {
  root.dataset.theme = t
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? '#0e0e0c' : '#f4f1ea')
  subs.forEach((f) => f())
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  let chosen = null
  try { chosen = localStorage.getItem(KEY) } catch { /* storage is off */ }
  if (!chosen) apply(e.matches ? 'dark' : 'light')
})
const choose = (t: string) => { apply(t); try { localStorage.setItem(KEY, t) } catch { /* storage is off; keep for this visit */ } }

export function ThemeSwitch() {
  const dark = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, now) === 'dark'
  const label = dark ? 'Switch to light' : 'Switch to dark'
  return (
    <button className="round theme" onClick={() => choose(dark ? 'light' : 'dark')} aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {dark ? <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /></> : <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />}
      </svg>
    </button>
  )
}
