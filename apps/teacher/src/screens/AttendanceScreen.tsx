import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { ApiFetch } from '@epe/local-db'
import {
  ATTENDANCE_STATUS_CHOICES,
  formatLocalDate,
  formatRosterSlotLabel,
  getLocalIsoDayOfWeek,
} from '../lib/attendanceSheet'
import { useAttendanceSheet } from '../lib/useAttendanceSheet'
import { matchesQuery } from '@epe/client/search'
import {
  Avatar,
  Badge,
  Banner,
  buttonClass,
  EmptyState,
  FormError,
  Icon,
  inputClass,
  linkButtonClass,
  Page,
  SearchInput,
  Spinner,
  statusButtonClass,
  statusPressedClass,
  toast,
  Toaster,
} from '@epe/ui'

type Props = { userId: string; schoolId: string; apiFetch: ApiFetch; onLogout: () => void }

const longDate = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export function AttendanceScreen({ userId, schoolId, apiFetch, onLogout }: Props) {
  const now = new Date()
  const sheet = useAttendanceSheet({
    userId,
    schoolId,
    apiFetch,
    date: formatLocalDate(now),
    dayOfWeek: getLocalIsoDayOfWeek(now),
  })
  const [filter, setFilter] = useState('')
  const [bulkBusy, setBulkBusy] = useState(false)

  const total = sheet.rows.length
  const marked = sheet.rows.filter((row) => row.status).length
  const unmarked = sheet.rows.filter((row) => !row.status)
  const counts = useMemo(
    () => ATTENDANCE_STATUS_CHOICES.map((choice) => ({ ...choice, count: sheet.rows.filter((row) => row.status === choice.status).length })),
    [sheet.rows],
  )
  const visibleRows = sheet.rows.filter((row) => matchesQuery(filter, row.firstName, row.lastName))
  const { pending, syncedAt, error: syncError } = sheet.sync

  // Cas courant : presque toute la classe est là, on ne corrige que les exceptions.
  async function markAllPresent() {
    setBulkBusy(true)
    try {
      for (const row of unmarked) await sheet.markAttendance(row.enrollmentId, 'PRESENT')
      toast(`${unmarked.length} élève${unmarked.length > 1 ? 's' : ''} marqué${unmarked.length > 1 ? 's' : ''} présent${unmarked.length > 1 ? 's' : ''}`)
    } finally {
      setBulkBusy(false)
    }
  }

  return (
    <Page
      title="Appel"
      actions={
        <div className="flex items-center gap-4">
          <Link to="/notes" className={linkButtonClass}>Notes</Link>
          <button className={linkButtonClass} onClick={onLogout}>Se déconnecter</button>
        </div>
      }
    >
      <div className="-mt-3 mb-6 flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-[var(--muted)]">{capitalize(longDate.format(now))}</p>
        <div className="flex items-center gap-3">
          {syncError ? (
            <Badge tone="danger">Synchronisation impossible</Badge>
          ) : pending > 0 ? (
            <Badge tone="warning">{pending} en attente d’envoi</Badge>
          ) : syncedAt ? (
            <Badge tone="success">Synchronisé à {syncedAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</Badge>
          ) : (
            <Badge>Pas encore synchronisé</Badge>
          )}
          <button className={`${linkButtonClass} inline-flex items-center gap-1.5`} onClick={sheet.synchronize}>
            <Icon name="refresh" size={14} />
            Synchroniser
          </button>
        </div>
      </div>

      {syncError && (
        <div className="mb-4">
          <Banner tone="warning">
            {syncError} Vos saisies sont gardées sur cet appareil et partiront dès que le serveur sera joignable.
          </Banner>
        </div>
      )}
      <FormError message={sheet.databaseError} />

      {sheet.slots.length === 0 ? (
        <EmptyState icon="calendar" title="Aucune séance aujourd’hui" hint="Si vous attendiez une séance, vérifiez l’emploi du temps auprès de l’école puis synchronisez." />
      ) : (
        <div className="space-y-5">
          <select className={inputClass} value={sheet.slotId ?? ''} onChange={(e) => sheet.selectSlot(e.target.value)} aria-label="Séance">
            {sheet.slots.map((slot) => (
              <option key={slot.id} value={slot.id}>{formatRosterSlotLabel(slot)}</option>
            ))}
          </select>

          {total > 0 && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm">
                  <span className="text-lg font-semibold tabular-nums">{marked}</span>
                  <span className="text-[var(--muted)]"> / {total} appelés</span>
                </p>
                <div className="flex items-center gap-3">
                  {total > 12 && <SearchInput value={filter} onChange={setFilter} placeholder="Chercher un élève" />}
                  {unmarked.length > 0 && (
                    <button className={buttonClass} onClick={markAllPresent} disabled={bulkBusy}>
                      {bulkBusy ? <Spinner size={14} /> : <Icon name="check" />}
                      Tout présent ({unmarked.length})
                    </button>
                  )}
                </div>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-xs bg-[var(--surface-hover)]" role="progressbar" aria-valuenow={marked} aria-valuemax={total} aria-label="Élèves appelés">
                <div className={`h-full transition-[width] duration-300 ${marked === total ? 'bg-[var(--success)]' : 'bg-[var(--accent)]'}`} style={{ width: `${(marked / total) * 100}%` }} />
              </div>
              <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--muted)]">
                {counts.map((choice) => (
                  <span key={choice.status}>
                    {choice.label} <span className="font-medium tabular-nums text-[var(--foreground)]">{choice.count}</span>
                  </span>
                ))}
              </p>
            </section>
          )}

          {total === 0 ? (
            <EmptyState icon="users" title="Aucun élève dans cette classe" hint="La liste est chargée à la synchronisation : connectez-vous au réseau de l’école une première fois." />
          ) : (
            <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {visibleRows.map((row) => (
                <li key={row.enrollmentId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5 text-sm">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={`${row.firstName} ${row.lastName}`} size={30} />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{row.lastName} {row.firstName}</p>
                      {row.pending === 1 && <p className="text-xs text-[var(--warning)]">à envoyer</p>}
                      {row.rejectedReason && <p className="text-xs text-[var(--danger)]">Refusé : {row.rejectedReason}</p>}
                    </div>
                  </div>
                  <div className="flex gap-1" role="group" aria-label={`Présence de ${row.firstName} ${row.lastName}`}>
                    {ATTENDANCE_STATUS_CHOICES.map(({ status, label }) => (
                      <button
                        key={status}
                        className={`${statusButtonClass} ${statusPressedClass[status] ?? ''}`}
                        aria-pressed={row.status === status}
                        onClick={() => sheet.markAttendance(row.enrollmentId, status)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </li>
              ))}
              {visibleRows.length === 0 && <li className="py-6 text-center text-sm text-[var(--muted)]">Aucun élève ne correspond à « {filter} ».</li>}
            </ul>
          )}
        </div>
      )}
      <Toaster />
    </Page>
  )
}
