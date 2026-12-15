import type { ApiFetch } from '@epe/local-db'
import {
  ATTENDANCE_STATUS_CHOICES,
  describeAttendanceSyncState,
  formatLocalDate,
  formatRosterSlotLabel,
  getLocalIsoDayOfWeek,
} from '../lib/attendanceSheet'
import { useAttendanceSheet } from '../lib/useAttendanceSheet'
import { FormError, inputClass, linkButtonClass, Page, statusButtonClass } from '@epe/client/ui'

type Props = { userId: string; schoolId: string; apiFetch: ApiFetch; onLogout: () => void }

export function AttendanceScreen({ userId, schoolId, apiFetch, onLogout }: Props) {
  const now = new Date()
  const sheet = useAttendanceSheet({
    userId,
    schoolId,
    apiFetch,
    date: formatLocalDate(now),
    dayOfWeek: getLocalIsoDayOfWeek(now),
  })

  return (
    <Page title="Appel" actions={<button className={linkButtonClass} onClick={onLogout}>Se déconnecter</button>}>
      <div className="mb-4 flex items-center justify-between gap-4 text-sm text-[var(--muted)]">
        <span>{describeAttendanceSyncState(sheet.sync)}</span>
        <button className={linkButtonClass} onClick={sheet.synchronize}>Synchroniser</button>
      </div>
      <FormError message={sheet.databaseError} />

      {sheet.slots.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">Aucune séance aujourd’hui.</p>
      ) : (
        <>
          <select className={inputClass} value={sheet.slotId ?? ''} onChange={(e) => sheet.selectSlot(e.target.value)}>
            {sheet.slots.map((slot) => (
              <option key={slot.id} value={slot.id}>{formatRosterSlotLabel(slot)}</option>
            ))}
          </select>
          <ul className="mt-4 divide-y divide-[var(--border)] border-y border-[var(--border)]">
            {sheet.rows.map((row) => (
              <li key={row.enrollmentId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <div>
                  {row.lastName} {row.firstName}
                  {row.pending === 1 && <span className="ml-2 text-[var(--muted)]">à envoyer</span>}
                  {row.rejectedReason && <p className="text-red-600">Refusé : {row.rejectedReason}</p>}
                </div>
                <div className="flex gap-1">
                  {ATTENDANCE_STATUS_CHOICES.map(({ status, label }) => (
                    <button
                      key={status}
                      className={statusButtonClass}
                      aria-pressed={row.status === status}
                      onClick={() => sheet.markAttendance(row.enrollmentId, status)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Page>
  )
}
