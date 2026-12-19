import { useState } from 'react'
import { Badge, EmptyState, LoadingList, OfflineNotice, selectClass } from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import { STUDENT_EXIT_REASON_LABEL, type StudentExitReason } from '../../lib/peopleLot2'
import { dataOf, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>

/** Registre des sorties / radiations d'élèves. */
export function StudentExitsTab({ api }: { api: Api }) {
  const exits = useApiData(() => api.getStudentExitsAction(), [api])
  const [reason, setReason] = useState<'ALL' | StudentExitReason>('ALL')

  const rows = dataOf(exits.result)
  if (exits.offline) return <OfflineNotice onRetry={exits.reload} />
  if (!rows) return <LoadingList rows={4} />

  const visible = reason === 'ALL' ? rows : rows.filter((r) => r.reason === reason)

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <select
          className={`${selectClass} !h-8 !w-44`}
          value={reason}
          onChange={(e) => setReason(e.target.value as 'ALL' | StudentExitReason)}
          aria-label="Motif"
        >
          <option value="ALL">Tous les motifs</option>
          {Object.entries(STUDENT_EXIT_REASON_LABEL).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <span className="text-sm text-[var(--muted)]">
          {visible.length} sortie{visible.length > 1 ? 's' : ''}
        </span>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon="graduation"
          title="Aucune sortie enregistrée"
          hint="Ouvrez la fiche d’un élève dans l’onglet Dossiers pour enregistrer un transfert, une radiation ou une fin de cycle."
        />
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted)]">
              <th className="py-2 font-normal">Élève</th>
              <th className="font-normal">Motif</th>
              <th className="font-normal">Date</th>
              <th className="font-normal">Destination / Note</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((exit) => (
              <tr key={exit.id} className="border-t border-[var(--border)]">
                <td className="py-2">
                  <span className="block font-medium">
                    {[exit.student.user.lastName?.toUpperCase(), exit.student.user.firstName].filter(Boolean).join(' ')}
                  </span>
                  <span className="block text-xs text-[var(--muted)]">{exit.student.matricule}</span>
                </td>
                <td>
                  <Badge tone="warning">{STUDENT_EXIT_REASON_LABEL[exit.reason as StudentExitReason]}</Badge>
                </td>
                <td className="tabular-nums text-[var(--muted)]">{formatIsoDate(exit.exitDate)}</td>
                <td className="text-[var(--muted)]">
                  {[exit.destinationSchool, exit.note].filter(Boolean).join(' — ') || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
