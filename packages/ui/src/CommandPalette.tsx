import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon, type IconName } from './primitives.tsx'

type Entry = { id: string; label: string; group: string; icon: IconName; keywords: string; run: () => void }

const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Aller à un écran au clavier : Ctrl+K, taper, flèches, Entrée. */
export function CommandPalette({
  views,
  onNavigate,
  onLogout,
  onClose,
}: {
  views: readonly { id: string; label: string; group: string; icon: IconName; keywords: string }[]
  onNavigate: (id: never) => void
  onLogout: () => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)

  const entries = useMemo<Entry[]>(
    () => [
      ...views.map((view) => ({ ...view, run: () => onNavigate(view.id as never) })),
      { id: 'logout', label: 'Se déconnecter', group: 'Session', icon: 'logout' as const, keywords: 'quitter sortir', run: onLogout },
    ],
    [views, onNavigate, onLogout],
  )

  const results = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean)
    return entries.filter((entry) => {
      const haystack = normalize(`${entry.label} ${entry.group} ${entry.keywords}`)
      return words.every((word) => haystack.includes(word))
    })
  }, [entries, query])

  useEffect(() => setIndex(0), [query])
  useEffect(() => {
    listRef.current?.children[index]?.scrollIntoView({ block: 'nearest' })
  }, [index])

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') onClose()
    else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setIndex((value) => (results.length ? (value + 1) % results.length : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setIndex((value) => (results.length ? (value - 1 + results.length) % results.length : 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      results[index]?.run()
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-start justify-center bg-[var(--overlay)] px-4 pt-[14vh]"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-label="Aller à" className="epe-pop-in w-full max-w-md overflow-hidden rounded-xs bg-[var(--background)] shadow-[var(--shadow-pop)]" onKeyDown={onKeyDown}>
        <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-3">
          <Icon name="search" className="text-[var(--muted)]" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Aller à un écran…"
            className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-[var(--muted)]"
            aria-label="Rechercher un écran"
          />
        </div>
        <ul ref={listRef} className="max-h-72 overflow-y-auto p-1.5">
          {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-[var(--muted)]">Aucun résultat.</li>}
          {results.map((entry, position) => (
            <li key={entry.id}>
              <button
                onMouseEnter={() => setIndex(position)}
                onClick={entry.run}
                aria-selected={position === index}
                className="flex h-9 w-full items-center gap-3 rounded-xs px-2.5 text-sm aria-selected:bg-[var(--accent-soft)] aria-selected:text-[var(--accent)]"
              >
                <Icon name={entry.icon} />
                <span className="flex-1 text-left">{entry.label}</span>
                <span className="text-xs text-[var(--muted)]">{entry.group}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-4 border-t border-[var(--border)] px-3 py-2 text-[11px] text-[var(--muted)]">
          <span>↑↓ naviguer</span>
          <span>Entrée ouvrir</span>
          <span>Échap fermer</span>
        </div>
      </div>
    </div>
  )
}
