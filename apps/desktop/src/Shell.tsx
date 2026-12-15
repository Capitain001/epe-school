import type { ReactNode } from 'react'
import { linkButtonClass, Page } from '@epe/client/ui'

export const VIEWS = [
  { id: 'classrooms', label: 'Classes' },
  { id: 'teachers', label: 'Enseignants' },
  { id: 'timetable', label: 'Emploi du temps' },
  { id: 'access', label: 'Accès' },
] as const

export type ViewId = (typeof VIEWS)[number]['id']

export function Shell({
  view,
  onNavigate,
  onLogout,
  children,
}: {
  view: ViewId
  onNavigate: (view: ViewId) => void
  onLogout: () => void
  children: ReactNode
}) {
  const current = VIEWS.find((v) => v.id === view)!
  return (
    <Page
      title={current.label}
      wide={view === 'timetable' || view === 'access'}
      actions={
        <button className={linkButtonClass} onClick={onLogout}>
          Se déconnecter
        </button>
      }
    >
      <nav className="mb-6 flex gap-5 text-sm">
        {VIEWS.map((item) => (
          <button
            key={item.id}
            aria-current={item.id === view ? 'page' : undefined}
            className="text-[var(--muted)] aria-[current=page]:font-medium aria-[current=page]:text-[var(--foreground)]"
            onClick={() => onNavigate(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
      {children}
    </Page>
  )
}
