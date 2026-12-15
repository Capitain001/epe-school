import type { ReactNode } from 'react'
import { linkButtonClass, Page } from '@epe/client/ui'

export const VIEWS = [
  { id: 'home', label: 'Accueil' },
  { id: 'year', label: 'Année' },
  { id: 'classrooms', label: 'Classes' },
  { id: 'subjects', label: 'Matières et salles' },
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
      <nav className="mb-6 flex flex-wrap gap-x-5 gap-y-1 text-sm">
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
