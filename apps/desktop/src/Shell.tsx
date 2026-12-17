import { useEffect, useState, type ReactNode } from 'react'
import { BrandMark, Icon, Spinner, type IconName } from '@epe/client/ui'
import { CommandPalette } from './components/CommandPalette'
import { useConnection } from './lib/connection'

type ViewDef = {
  id: string
  label: string
  group: string
  icon: IconName
  /** Une ligne sous le titre de la page. */
  hint: string
  /** Largeur du contenu (classes Tailwind complètes, générées statiquement). */
  width: string
  keywords: string
}

export const VIEWS = [
  { id: 'home', label: 'Accueil', group: 'Pilotage', icon: 'home', hint: 'Où en est la mise en place de l’école.', width: 'max-w-4xl', keywords: 'tableau de bord étapes démarrer' },
  { id: 'year', label: 'Année', group: 'Structure', icon: 'calendar', hint: 'Années scolaires et leurs périodes.', width: 'max-w-3xl', keywords: 'année scolaire trimestre semestre période' },
  { id: 'classrooms', label: 'Classes', group: 'Structure', icon: 'classes', hint: 'Niveaux, classes, matières et enseignants par classe.', width: 'max-w-4xl', keywords: 'niveau cycle classe coefficient' },
  { id: 'subjects', label: 'Matières et salles', group: 'Structure', icon: 'book', hint: 'Les matières enseignées et les salles disponibles.', width: 'max-w-3xl', keywords: 'matière salle discipline' },
  { id: 'students', label: 'Élèves', group: 'Personnes', icon: 'graduation', hint: 'Dossiers des élèves et leur classe de l’année.', width: 'max-w-5xl', keywords: 'élève matricule inscription affectation classe admission' },
  { id: 'teachers', label: 'Enseignants', group: 'Personnes', icon: 'users', hint: 'Comptes et fiches des enseignants.', width: 'max-w-4xl', keywords: 'professeur compte mot de passe' },
  { id: 'timetable', label: 'Emploi du temps', group: 'Planning', icon: 'clock', hint: 'Créneaux par classe, enseignant et salle.', width: 'max-w-5xl', keywords: 'horaire créneau séance planning' },
  { id: 'access', label: 'Accès', group: 'Administration', icon: 'shield', hint: 'Comptes, connexions récentes, blocages.', width: 'max-w-5xl', keywords: 'sécurité session appareil bloquer connexion' },
  { id: 'settings', label: 'Paramètres', group: 'Administration', icon: 'sliders', hint: 'Préférences de l’application sur cet appareil.', width: 'max-w-3xl', keywords: 'réglages thème sombre clair apparence préférences configuration' },
] as const satisfies readonly ViewDef[]

export type ViewId = (typeof VIEWS)[number]['id']

const GROUPS = [...new Set(VIEWS.map((v) => v.group))]
const COLLAPSE_KEY = 'epe.sidebar.collapsed'

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1'
  } catch {
    return false
  }
}

function ConnectionChip({ hubUrl, collapsed, onRetry }: { hubUrl: string; collapsed: boolean; onRetry: () => void }) {
  const state = useConnection()
  const host = hubUrl.replace(/^https?:\/\//, '')
  const offline = state === 'offline'
  const label = offline ? 'Serveur injoignable' : state === 'online' ? 'Connecté' : 'En attente'
  return (
    <div
      className="flex items-center gap-2 px-2 py-1.5 text-xs text-[var(--muted)]"
      title={`${label} · ${host}`}
    >
      <span className={`relative flex h-2 w-2 shrink-0 ${collapsed ? 'mx-auto' : ''}`}>
        <span className={`absolute inset-0 rounded-full ${offline ? 'bg-[var(--danger)]' : state === 'online' ? 'bg-[var(--success)]' : 'bg-[var(--muted)]'}`} />
      </span>
      {!collapsed && (
        <span className="min-w-0 flex-1">
          <span className={`block truncate ${offline ? 'text-[var(--danger)]' : ''}`}>{label}</span>
          <span className="block truncate opacity-80">{host}</span>
        </span>
      )}
      {!collapsed && offline && (
        <button className="rounded-xs p-1 hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]" onClick={onRetry} aria-label="Réessayer">
          <Icon name="refresh" size={14} />
        </button>
      )}
    </div>
  )
}

export function Shell({
  view,
  onNavigate,
  onLogout,
  schoolName,
  hubUrl,
  children,
}: {
  view: ViewId
  onNavigate: (view: ViewId) => void
  onLogout: () => void
  schoolName?: string
  hubUrl: string
  children: ReactNode
}) {
  const current = VIEWS.find((v) => v.id === view)!
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [paletteOpen, setPaletteOpen] = useState(false)
  // Relire la vue courante : change la clé du contenu, donc relance ses chargements
  const [reloadKey, setReloadKey] = useState(0)
  const [reloading, setReloading] = useState(false)

  function toggleCollapsed() {
    setCollapsed((value) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, value ? '0' : '1')
      } catch {
        /* préférence non gardée */
      }
      return !value
    })
  }

  function retry() {
    setReloading(true)
    setReloadKey((key) => key + 1)
    setTimeout(() => setReloading(false), 600)
  }

  // Raccourcis : Ctrl/⌘+K (palette), Alt+1…9 (écrans), Ctrl/⌘+B (barre latérale)
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const mod = event.ctrlKey || event.metaKey
      if (mod && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((open) => !open)
      } else if (mod && event.key.toLowerCase() === 'b') {
        event.preventDefault()
        toggleCollapsed()
      } else if (event.altKey && /^[1-9]$/.test(event.key)) {
        const target = VIEWS[Number(event.key) - 1]
        if (target) {
          event.preventDefault()
          onNavigate(target.id)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onNavigate])

  return (
    <div className="flex h-full">
      <aside
        className={`flex shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-[width] duration-150 ${collapsed ? 'w-14' : 'w-60'}`}
      >
        <div className={`flex h-12 shrink-0 items-center gap-2.5 border-b border-[var(--border)] ${collapsed ? 'justify-center' : 'px-4'}`}>
          <BrandMark size={26} />
          {!collapsed && (
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-semibold" title={schoolName}>{schoolName ?? 'EPE school'}</span>
              <span className="block text-[11px] text-[var(--muted)]">Gestion de l’école</span>
            </span>
          )}
        </div>

        <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-3" aria-label="Navigation principale">
          {GROUPS.map((group) => (
            <div key={group} className="space-y-0.5">
              {!collapsed && (
                <p className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">{group}</p>
              )}
              {VIEWS.map((item, index) =>
                item.group !== group ? null : (
                  <button
                    key={item.id}
                    aria-current={item.id === view ? 'page' : undefined}
                    title={collapsed ? `${item.label} (Alt+${index + 1})` : undefined}
                    onClick={() => onNavigate(item.id)}
                    className={`group relative flex h-9 w-full items-center gap-3 rounded-xs text-sm text-[var(--muted)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)] aria-[current=page]:bg-[var(--accent-soft)] aria-[current=page]:font-medium aria-[current=page]:text-[var(--accent)] ${collapsed ? 'justify-center' : 'px-2.5'}`}
                  >
                    {item.id === view && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-xs bg-[var(--accent)]" />}
                    <Icon name={item.icon} size={17} />
                    {!collapsed && <span className="flex-1 truncate text-left">{item.label}</span>}
                    {!collapsed && <kbd className="hidden text-[10px] opacity-0 transition group-hover:opacity-60 lg:inline">Alt+{index + 1}</kbd>}
                  </button>
                ),
              )}
            </div>
          ))}
        </nav>

        <div className="space-y-1 border-t border-[var(--border)] p-2">
          <ConnectionChip hubUrl={hubUrl} collapsed={collapsed} onRetry={retry} />
          <button
            onClick={onLogout}
            title={collapsed ? 'Se déconnecter' : undefined}
            className={`flex h-9 w-full items-center gap-3 rounded-xs text-sm text-[var(--muted)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)] ${collapsed ? 'justify-center' : 'px-2.5'}`}
          >
            <Icon name="logout" size={17} />
            {!collapsed && 'Se déconnecter'}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-3 border-b border-[var(--border)] px-4">
          <button
            onClick={toggleCollapsed}
            className="rounded-xs p-1.5 text-[var(--muted)] transition hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
            aria-label={collapsed ? 'Déplier la barre latérale' : 'Replier la barre latérale'}
            title="Barre latérale (Ctrl+B)"
          >
            <Icon name="panel" size={17} />
          </button>
          <p className="flex items-center gap-1.5 text-sm text-[var(--muted)]">
            {current.group}
            <Icon name="chevronRight" size={13} />
            <span className="font-medium text-[var(--foreground)]">{current.label}</span>
          </p>
          <div className="flex-1" />
          {reloading && <Spinner size={14} />}
          <button
            onClick={() => setPaletteOpen(true)}
            className="flex h-8 w-56 items-center gap-2 rounded-xs border border-[var(--border)] px-2.5 text-sm text-[var(--muted)] transition hover:border-[var(--muted)]/60"
          >
            <Icon name="search" size={14} />
            <span className="flex-1 text-left">Aller à…</span>
            <kbd className="rounded-xs bg-[var(--surface-hover)] px-1.5 text-[11px]">Ctrl K</kbd>
          </button>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div key={view} className={`epe-fade-in mx-auto w-full px-8 py-8 ${current.width}`}>
            <div className="mb-7 space-y-1">
              <h1 className="text-2xl font-semibold tracking-tight">{current.label}</h1>
              <p className="text-sm text-[var(--muted)]">{current.hint}</p>
            </div>
            <div key={reloadKey}>{children}</div>
          </div>
        </main>
      </div>

      {paletteOpen && (
        <CommandPalette
          views={VIEWS}
          onClose={() => setPaletteOpen(false)}
          onNavigate={(id) => {
            setPaletteOpen(false)
            onNavigate(id)
          }}
          onLogout={() => {
            setPaletteOpen(false)
            onLogout()
          }}
        />
      )}
    </div>
  )
}
