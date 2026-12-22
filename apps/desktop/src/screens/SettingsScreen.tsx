import type { ReactNode } from 'react'
import { Icon, toast, type IconName } from '@epe/ui'
import { setThemeMode, useThemeMode, type ThemeMode } from '@epe/ui/theme'
import { CloudSyncSection } from './settings/CloudSyncSection'

/** Une rubrique de réglages : libellé à gauche, contrôles à droite, séparée des autres par un trait. */
function SettingsSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-[var(--border)] py-6 first:border-t-0 first:pt-0 md:grid-cols-[14rem_1fr] md:gap-10">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="text-sm text-[var(--muted)]">{description}</p>
      </div>
      <div>{children}</div>
    </section>
  )
}

const THEME_OPTIONS: { mode: ThemeMode; label: string; hint: string; icon: IconName }[] = [
  { mode: 'system', label: 'Automatique', hint: 'Suit le réglage de l’appareil', icon: 'monitor' },
  { mode: 'light', label: 'Clair', hint: 'Fond blanc', icon: 'sun' },
  { mode: 'dark', label: 'Sombre', hint: 'Fond sombre, moins éblouissant', icon: 'moon' },
]

/** Aperçu miniature : reproduit le fond, la barre latérale et une ligne d'accent du thème. */
function ThemePreview({ mode }: { mode: ThemeMode }) {
  const palette = (dark: boolean) => (dark ? { bg: '#0f1114', side: '#14161a', line: '#272a31', accent: '#6d94ff' } : { bg: '#ffffff', side: '#f7f8fa', line: '#e4e7ec', accent: '#1d4ed8' })
  const half = (dark: boolean, width: string) => {
    const c = palette(dark)
    return (
      <div className="flex h-full" style={{ width, background: c.bg }}>
        <div className="h-full w-1/3" style={{ background: c.side, borderRight: `1px solid ${c.line}` }} />
        <div className="flex flex-1 flex-col gap-1.5 p-2">
          <span className="h-1.5 w-3/5 rounded-xs" style={{ background: c.accent }} />
          <span className="h-1 w-full rounded-xs" style={{ background: c.line }} />
          <span className="h-1 w-4/5 rounded-xs" style={{ background: c.line }} />
        </div>
      </div>
    )
  }
  return (
    <div className="flex h-16 w-full overflow-hidden rounded-xs border border-[var(--border)]" aria-hidden="true">
      {mode === 'system' ? <>{half(false, '50%')}{half(true, '50%')}</> : half(mode === 'dark', '100%')}
    </div>
  )
}

/** Paramètres de l'application. Chaque nouvelle préférence ajoute une `SettingsSection`. */
export function SettingsScreen() {
  const current = useThemeMode()

  function choose(mode: ThemeMode) {
    if (mode === current) return
    setThemeMode(mode)
    toast(`Thème : ${THEME_OPTIONS.find((option) => option.mode === mode)!.label.toLowerCase()}`)
  }

  return (
    <div>
      <SettingsSection title="Apparence" description="Thème de l’application sur cet appareil. Le choix est gardé pour la prochaine ouverture.">
        <div role="radiogroup" aria-label="Thème" className="grid grid-cols-3 gap-3">
          {THEME_OPTIONS.map((option) => {
            const selected = option.mode === current
            return (
              <button
                key={option.mode}
                role="radio"
                aria-checked={selected}
                onClick={() => choose(option.mode)}
                className="flex flex-col items-stretch justify-start gap-2 rounded-xs border border-[var(--border)] p-2 text-left transition hover:border-[var(--muted)]/60 aria-checked:border-[var(--accent)] aria-checked:ring-2 aria-checked:ring-[var(--ring)]"
              >
                <ThemePreview mode={option.mode} />
                <span className="flex items-center gap-2 px-0.5 pb-0.5 text-sm font-medium">
                  <Icon name={option.icon} className={selected ? 'text-[var(--accent)]' : 'text-[var(--muted)]'} />
                  {option.label}
                  {selected && <Icon name="check" size={14} className="ml-auto text-[var(--accent)]" />}
                </span>
                <span className="block px-0.5 pb-0.5 text-xs text-[var(--muted)]">{option.hint}</span>
              </button>
            )
          })}
        </div>
      </SettingsSection>

      <SettingsSection
        title="Synchronisation cloud"
        description="Relie le serveur local de l’école au portail cloud pour sauvegarder les données et alimenter la vue multi-sites."
      >
        <CloudSyncSection />
      </SettingsSection>
    </div>
  )
}
