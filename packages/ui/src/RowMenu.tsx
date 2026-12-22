import { useEffect, useRef, useState } from 'react'

export type RowMenuItem = { label: string; onSelect: () => void; danger?: boolean; disabled?: boolean }

export function RowMenu({ label, items }: { label: string; items: RowMenuItem[] }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative inline-flex">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="h-7 w-7 rounded-xs text-[var(--muted)] hover:bg-[var(--surface-hover)]"
      >
        ⋯
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-1 w-44 rounded-xs border border-[var(--border)] bg-[var(--background)] py-1 text-left shadow-[var(--shadow-pop)]">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              disabled={item.disabled}
              onClick={() => { setOpen(false); item.onSelect() }}
              className={`block w-full px-3 py-1.5 text-left hover:bg-[var(--surface-hover)] disabled:opacity-50 ${item.danger ? 'text-[var(--danger)]' : ''}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}