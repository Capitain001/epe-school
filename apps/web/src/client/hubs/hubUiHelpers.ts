// Règles pures de présentation pour les pages web « Postes locaux » et « Vue multi-sites » (T1d-suite).

export type HubEnrollmentStatusValue = 'PENDING' | 'ACTIVE' | 'REVOKED'
export type FounderSyncStatusValue = 'SYNCED' | 'SYNCING' | 'OFFLINE' | 'NEVER_SYNCED'
export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info'

export function describeHubEnrollmentStatus(status: HubEnrollmentStatusValue): {
  label: string
  tone: StatusTone
} {
  switch (status) {
    case 'ACTIVE':
      return { label: 'Actif', tone: 'success' }
    case 'PENDING':
      return { label: 'En attente', tone: 'warning' }
    case 'REVOKED':
      return { label: 'Révoqué', tone: 'danger' }
  }
}

export function describeFounderSyncStatus(status: FounderSyncStatusValue): {
  label: string
  tone: StatusTone
  provisional: boolean
} {
  switch (status) {
    case 'SYNCED':
      return { label: 'Synchronisé', tone: 'success', provisional: false }
    case 'SYNCING':
      return { label: 'Synchronisation en cours', tone: 'info', provisional: true }
    case 'OFFLINE':
      return { label: 'Hors ligne', tone: 'warning', provisional: false }
    case 'NEVER_SYNCED':
      return { label: 'Jamais synchronisé', tone: 'neutral', provisional: false }
  }
}

const BADGE_CLASSES: Record<StatusTone, string> = {
  success: 'border-emerald-600/25 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400',
  warning: 'border-amber-600/25 bg-amber-600/10 text-amber-800 dark:text-amber-300',
  danger: 'border-destructive/25 bg-destructive/10 text-destructive',
  info: 'border-blue-600/25 bg-blue-600/10 text-blue-700 dark:text-blue-400',
  neutral: 'border-border bg-muted text-muted-foreground',
}

export function statusBadgeClass(tone: StatusTone): string {
  return `inline-flex items-center rounded-xs border px-2 py-0.5 text-xs font-medium ${BADGE_CLASSES[tone]}`
}

export function formatMoneyAmount(amount: number, currency: string): string {
  const safeCurrency = currency?.trim() || 'XOF'
  try {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: safeCurrency,
      maximumFractionDigits: safeCurrency === 'XOF' ? 0 : 2,
    }).format(amount)
  } catch {
    return `${new Intl.NumberFormat('fr-FR').format(amount)} ${safeCurrency}`
  }
}

export function formatFrenchDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
