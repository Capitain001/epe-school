import { useEffect, useId, useRef, useState, useSyncExternalStore, type InputHTMLAttributes, type ReactNode } from 'react'

// Styles à plat : pas de card sur les formulaires, rounded-xs au maximum.
export const inputClass =
  'h-9 w-full rounded-xs border border-[var(--border)] bg-[var(--background)] px-3 text-sm outline-none placeholder:text-[var(--muted)]/70 hover:border-[var(--muted)]/60 focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]'
export const buttonClass =
  'inline-flex h-9 items-center justify-center gap-2 rounded-xs bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-foreground)] transition hover:brightness-110 active:brightness-95 disabled:opacity-50 disabled:hover:brightness-100'
export const secondaryButtonClass =
  'inline-flex h-9 items-center justify-center gap-2 rounded-xs border border-[var(--border)] bg-[var(--background)] px-4 text-sm font-medium transition hover:bg-[var(--surface-hover)] disabled:opacity-50'
export const dangerButtonClass =
  'inline-flex h-9 items-center justify-center gap-2 rounded-xs bg-[var(--danger)] px-4 text-sm font-medium text-white transition hover:brightness-110 disabled:opacity-50'
export const statusButtonClass =
  'h-8 rounded-xs border border-[var(--border)] px-2.5 text-xs transition hover:bg-[var(--surface-hover)]'
/** Teinte d'un bouton de statut d'appel une fois choisi (aria-pressed). */
export const statusPressedClass: Record<string, string> = {
  PRESENT: 'aria-pressed:border-[var(--success)] aria-pressed:bg-[var(--success)] aria-pressed:text-white',
  ABSENT: 'aria-pressed:border-[var(--danger)] aria-pressed:bg-[var(--danger)] aria-pressed:text-white',
  LATE: 'aria-pressed:border-[var(--warning)] aria-pressed:bg-[var(--warning)] aria-pressed:text-white',
  EXCUSED: 'aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--accent)] aria-pressed:text-[var(--accent-foreground)]',
}
export const linkButtonClass =
  'text-sm text-[var(--muted)] underline-offset-2 transition hover:text-[var(--foreground)] hover:underline disabled:opacity-50 disabled:hover:no-underline'
export const selectClass = inputClass
export const dangerLinkClass =
  'text-sm text-[var(--danger)] underline-offset-2 hover:underline disabled:opacity-50 disabled:hover:no-underline'

/* ───────────────────────── Icônes (traits, 24×24) ───────────────────────── */

const ICONS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  calendar: 'M5 4.5h14a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2zM8 2.5v4M16 2.5v4M3 10h18',
  classes: 'M4 3h6v6H4zM14 3h6v6h-6zM14 13h6v6h-6zM4 13h6v6H4z',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM20 17v4H6.5A2.5 2.5 0 0 1 4 18.5',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  shield: 'M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6zM9 12l2 2 4-4',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  wifi: 'M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01M2 9a15 15 0 0 1 20 0',
  wifiOff: 'M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 4.2-2.6M5 12.9a10 10 0 0 1 5.2-2.7M12 19.5h.01M19 12.9a10 10 0 0 0-2.2-1.7M22 8.8a15 15 0 0 0-8.4-3.7',
  check: 'M5 12.5 9.5 17 19 7.5',
  x: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  trash: 'M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6M10 11v6M14 11v6',
  copy: 'M11 9h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  eyeOff: 'M9.9 5.2A9.8 9.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.9 3.8M6.6 6.6C3.7 8.5 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M2 2l20 20M10 10a3 3 0 0 0 4 4',
  chevronRight: 'm9 6 6 6-6 6',
  chevronLeft: 'm15 6-6 6 6 6',
  chevronDown: 'm6 9 6 6 6-6',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  alert: 'M12 3.5 2.5 20h19zM12 10v4.5M12 17.5h.01',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
  refresh: 'M21 12a9 9 0 1 1-3-6.7M21 4v5h-5',
  panel: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 4v16',
  circle: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
  sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  graduation: 'M22 10 12 5 2 10l10 5zM6 12v5c3 2 9 2 12 0v-5M22 10v6',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  monitor: 'M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8 21h8M12 17v4',
  server: 'M5 3h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM5 13h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2zM7 7h.01M7 17h.01',
} as const

export type IconName = keyof typeof ICONS

export function Icon({ name, size = 16, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className ?? ''}`}
    >
      <path d={ICONS[name]} />
    </svg>
  )
}

/* ───────────────────────── Marque, avatar, pastille ───────────────────────── */

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-xs bg-[var(--accent)] font-semibold tracking-tight text-[var(--accent-foreground)]"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden="true"
    >
      E
    </span>
  )
}

export function initialsOf(...parts: (string | null | undefined)[]) {
  const letters = parts
    .flatMap((part) => (part ?? '').trim().split(/\s+/))
    .filter(Boolean)
    .map((word) => word[0]!.toUpperCase())
  return (letters.length > 1 ? letters[0]! + letters[letters.length - 1]! : (letters[0] ?? '?')).slice(0, 2)
}

/** Photo si `src` est fourni, sinon initiales (aussi tant que la photo se charge ou si elle est introuvable). */
export function Avatar({ name, size = 28, src }: { name: string; size?: number; src?: string | null }) {
  if (src) {
    return <img src={src} alt="" draggable={false} className="shrink-0 rounded-xs object-cover" style={{ width: size, height: size }} />
  }
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-xs bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      aria-hidden="true"
    >
      {initialsOf(name)}
    </span>
  )
}

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger'
const TONE_CLASS: Record<Tone, string> = {
  neutral: 'bg-[var(--surface-hover)] text-[var(--muted)]',
  accent: 'bg-[var(--accent-soft)] text-[var(--accent)]',
  success: 'bg-[var(--success-soft)] text-[var(--success)]',
  warning: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  danger: 'bg-[var(--danger-soft)] text-[var(--danger)]',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex h-5 items-center whitespace-nowrap rounded-xs px-1.5 text-xs font-medium ${TONE_CLASS[tone]}`}>
      {children}
    </span>
  )
}

/* ───────────────────────── États : chargement, vide, avertissement ───────────────────────── */

export function Spinner({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className="epe-spin shrink-0" role="status" aria-label="Chargement">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`epe-skeleton ${className}`} aria-hidden="true" />
}

/** Lignes fantômes d'une liste en cours de chargement. */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Chargement">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 border-t border-[var(--border)] pt-3">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  )
}

export function EmptyState({
  icon = 'circle',
  title,
  hint,
  action,
}: {
  icon?: IconName
  title: string
  hint?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="epe-fade-in flex flex-col items-center gap-2 border-y border-dashed border-[var(--border)] px-4 py-10 text-center">
      <span className="mb-1 inline-flex h-10 w-10 items-center justify-center rounded-xs bg-[var(--surface-hover)] text-[var(--muted)]">
        <Icon name={icon} size={20} />
      </span>
      <p className="text-sm font-medium">{title}</p>
      {hint && <p className="max-w-sm text-sm text-[var(--muted)]">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

const BANNER: Record<Exclude<Tone, 'neutral' | 'accent'> | 'info', { icon: IconName; line: string; bg: string }> = {
  info: { icon: 'info', line: 'border-[var(--accent)]', bg: 'bg-[var(--accent-soft)]' },
  success: { icon: 'check', line: 'border-[var(--success)]', bg: 'bg-[var(--success-soft)]' },
  warning: { icon: 'alert', line: 'border-[var(--warning)]', bg: 'bg-[var(--warning-soft)]' },
  danger: { icon: 'alert', line: 'border-[var(--danger)]', bg: 'bg-[var(--danger-soft)]' },
}

/** Message en ligne : bord coloré, fond léger. `action` = bouton ou lien à droite. */
export function Banner({
  tone = 'info',
  children,
  action,
}: {
  tone?: keyof typeof BANNER
  children: ReactNode
  action?: ReactNode
}) {
  const style = BANNER[tone]
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`epe-fade-in flex items-start gap-3 border-l-2 px-3 py-2.5 text-sm ${style.line} ${style.bg}`}>
      <Icon name={style.icon} className="mt-0.5" />
      <div className="min-w-0 flex-1">{children}</div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="text-[var(--muted)]">{label}</span>
      {children}
    </label>
  )
}

export function FormError({ message }: { message: string | null }) {
  return message ? (
    <p role="alert" className="flex items-start gap-2 text-sm text-[var(--danger)]">
      <Icon name="alert" className="mt-0.5" />
      <span>{message}</span>
    </p>
  ) : null
}

/** Champ mot de passe avec bouton afficher/masquer. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'>) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <input {...props} type={shown ? 'text' : 'password'} className={`${inputClass} pr-9`} />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setShown((value) => !value)}
        aria-label={shown ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)]"
      >
        <Icon name={shown ? 'eyeOff' : 'eye'} />
      </button>
    </div>
  )
}

/** Champ de recherche d'une liste (filtre local, sans accent ni casse). */
export function SearchInput({
  value,
  onChange,
  placeholder = 'Rechercher…',
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <div className="relative w-64 max-w-full">
      <Icon name="search" size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
      <input
        className={`${inputClass} !h-8 pl-8 pr-7`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
      {value && (
        <button
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-xs p-1 text-[var(--muted)] hover:text-[var(--foreground)]"
          onClick={() => onChange('')}
          aria-label="Effacer la recherche"
        >
          <Icon name="x" size={12} />
        </button>
      )}
    </div>
  )
}

/** Titre de section : libellé discret + trait, action facultative à droite. */
export function SectionTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className="text-sm font-semibold">{children}</h2>
      {actions}
    </div>
  )
}

/* ───────────────────────── Pages ───────────────────────── */

/** Page autonome (application enseignant, états de démarrage) : barre de marque + titre + contenu. */
export function Page({
  title,
  children,
  actions,
  wide,
}: {
  title: string
  children: ReactNode
  actions?: ReactNode
  wide?: boolean
}) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border)] px-6">
        <span className="flex items-center gap-2.5 text-sm font-semibold">
          <BrandMark size={22} />
          EPE school
        </span>
        {actions}
      </header>
      <main className={`epe-fade-in mx-auto w-full flex-1 px-6 py-8 ${wide ? 'max-w-5xl' : 'max-w-3xl'}`}>
        <h1 className="mb-6 text-xl font-semibold tracking-tight">{title}</h1>
        {children}
      </main>
    </div>
  )
}

/** Écrans d'entrée (serveur, connexion, mot de passe) : colonne étroite, centrée, sans card. */
export function AuthPage({
  title,
  subtitle,
  children,
  actions,
}: {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="flex h-12 shrink-0 items-center justify-end px-6">{actions}</header>
      <main className="epe-fade-in mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 pb-16">
        <div className="mb-8 space-y-4">
          <BrandMark size={36} />
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
            {subtitle && <p className="text-sm text-[var(--muted)]">{subtitle}</p>}
          </div>
        </div>
        {children}
      </main>
    </div>
  )
}

/* ───────────────────────── Notifications ───────────────────────── */

type ToastItem = { id: number; message: string; tone: 'success' | 'danger' | 'info'; icon?: ReactNode; detail?: string }
let toasts: ToastItem[] = []
let nextToastId = 1
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())

/** Affiche une notification brève (utilisable hors composant ; `<Toaster />` doit être monté une fois). */
export function toast(message: string, tone: ToastItem['tone'] = 'success', extra?: { icon?: ReactNode; detail?: string }) {
  const id = nextToastId++
  toasts = [...toasts.slice(-3), { id, message, tone, ...extra }]
  emit()
  setTimeout(() => dismissToast(id), tone === 'danger' ? 6500 : 3800)
}

function dismissToast(id: number) {
  toasts = toasts.filter((item) => item.id !== id)
  emit()
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export function Toaster() {
  const items = useSyncExternalStore(subscribe, () => toasts)
  const ref = useRef<HTMLDivElement>(null)

  // Un <dialog> modal passe au-dessus de tout z-index : on (ré)ouvre le conteneur en popover pour rester visible.
  useEffect(() => {
    const element = ref.current
    if (!element?.showPopover) return
    if (element.matches(':popover-open')) element.hidePopover()
    if (items.length) element.showPopover()
  }, [items])

  return (
    <div
      ref={ref}
      popover="manual"
      className="pointer-events-none fixed inset-auto right-4 top-4 z-50 m-0 flex w-80 flex-col gap-2 overflow-visible border-0 bg-transparent p-0 text-[var(--foreground)]"
      aria-live="polite"
    >
      {items.map((item) => (
        <div
          key={item.id}
          className="epe-pop-in pointer-events-auto flex items-start gap-2.5 rounded-xs bg-[var(--background)] px-3 py-2.5 text-sm shadow-[var(--shadow-pop)]"
        >
          {item.icon ?? (
            <Icon
              name={item.tone === 'danger' ? 'alert' : item.tone === 'info' ? 'info' : 'check'}
              className={`mt-0.5 ${item.tone === 'danger' ? 'text-[var(--danger)]' : item.tone === 'info' ? 'text-[var(--accent)]' : 'text-[var(--success)]'}`}
            />
          )}
          <span className="min-w-0 flex-1">
            {item.message}
            {item.detail && <span className="block truncate text-xs text-[var(--muted)]">{item.detail}</span>}
          </span>
          <button className="text-[var(--muted)] hover:text-[var(--foreground)]" onClick={() => dismissToast(item.id)} aria-label="Fermer">
            <Icon name="x" size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}

/* ───────────────────────── Panneau latéral ───────────────────────── */

/** Panneau à droite pour consulter ou modifier une fiche sans quitter la liste. Échap ou clic à côté = fermer. */
export function Drawer({
  title,
  subtitle,
  children,
  onClose,
}: {
  title: string
  subtitle?: ReactNode
  children: ReactNode
  onClose: () => void
}) {
  const titleId = useId()
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-[var(--overlay)]" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-labelledby={titleId} className="epe-slide-in flex h-full w-full max-w-md flex-col bg-[var(--background)] shadow-[var(--shadow-pop)]">
        <header className="flex items-start justify-between gap-4 border-b border-[var(--border)] px-6 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-base font-semibold">{title}</h2>
            {subtitle && <p className="text-sm text-[var(--muted)]">{subtitle}</p>}
          </div>
          <button className="rounded-xs p-1 text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]" onClick={onClose} aria-label="Fermer">
            <Icon name="x" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </aside>
    </div>
  )
}

/* ───────────────────────── Dialogue de confirmation ───────────────────────── */

/** Confirmation d'une action destructive : Échap ou clic à côté = annuler ; le focus part sur « Annuler ». */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  danger = true,
  busy,
  onConfirm,
  onCancel,
}: {
  title: string
  message?: ReactNode
  confirmLabel: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const titleId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    cancelRef.current?.focus()
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onCancel()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[var(--overlay)] p-4"
      onMouseDown={(event) => event.target === event.currentTarget && onCancel()}
    >
     <div role="alertdialog" aria-modal="true" aria-labelledby={titleId} className="epe-pop-in w-full max-w-lg space-y-4 rounded-xs bg-[var(--background)] p-5 shadow-[var(--shadow-pop)]">
        <div className="space-y-1.5">
          <h2 id={titleId} className="text-base font-semibold">{title}</h2>
          {message && <p className="text-sm text-[var(--muted)]">{message}</p>}
        </div>
        <div className="flex justify-end gap-2">
          <button ref={cancelRef} className={secondaryButtonClass} onClick={onCancel} disabled={busy}>Annuler</button>
          <button className={danger ? dangerButtonClass : buttonClass} onClick={onConfirm} disabled={busy}>
            {busy && <Spinner size={14} />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
