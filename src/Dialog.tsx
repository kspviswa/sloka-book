import { useEffect, useRef, type ReactNode } from 'react'

export function Dialog({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return (
    <dialog ref={ref} className={wide ? 'wide' : ''} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="sheet">
        <div className="top"><h2>{title}</h2><button className="plain" onClick={onClose}>Close</button></div>
        {children}
      </div>
    </dialog>
  )
}
