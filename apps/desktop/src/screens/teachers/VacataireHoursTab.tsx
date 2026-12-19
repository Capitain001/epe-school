import { useState } from 'react'
import {
  Badge,
  EmptyState,
  inputClass,
  LoadingList,
  OfflineNotice,
  secondaryButtonClass,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { downloadCsv } from '../../lib/exportTable'
import { EMPLOYMENT_TYPE_LABEL, type EmploymentType } from '../../lib/peopleLot2'
import { currentYearMonth } from '../../lib/treasuryLot41'
import { dataOf, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>

/** Suivi mensuel des heures vacataires : confirmées (avec LessonLog) vs à confirmer (Lot 4.3). */
export function VacataireHoursTab({ api }: { api: Api }) {
  const [month, setMonth] = useState(currentYearMonth)
  const [onlyVacataire, setOnlyVacataire] = useState(true)

  const report = useApiData(
    () => api.getVacataireHoursAction({ month, onlyVacataire }),
    [api, month, onlyVacataire],
  )

  if (report.offline) return <OfflineNotice onRetry={report.reload} />
  const data = dataOf(report.result)
  if (!data) return <LoadingList rows={5} />

  function exportHours() {
    if (!data) return
    downloadCsv(
      `heures-vacataires-${data.month}.csv`,
      [
        'Enseignant',
        'Contrat',
        'Heures confirmées (cahier de textes)',
        'Séances confirmées',
        'Heures à confirmer (sans cahier)',
        'Séances à confirmer',
        'Séances annulées',
        'Remplacements assurés',
      ],
      data.rows.map((r) => [
        r.teacherName,
        r.employmentType ? EMPLOYMENT_TYPE_LABEL[r.employmentType as EmploymentType] : '—',
        r.confirmedHours,
        r.confirmedSessions,
        r.unconfirmedHours,
        r.unconfirmedSessions,
        r.canceledSessions,
        r.substitutedInSessions,
      ]),
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div className="flex flex-wrap items-center gap-4">
          <input
            type="month"
            className={`${inputClass} w-44`}
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Mois de relevé"
          />
          <label className="inline-flex items-center gap-2 text-xs text-[var(--muted)]">
            <input
              type="checkbox"
              checked={onlyVacataire}
              onChange={(e) => setOnlyVacataire(e.target.checked)}
            />
            Vacataires uniquement
          </label>
        </div>

        {data.rows.length > 0 && (
          <button type="button" className={secondaryButtonClass} onClick={exportHours}>
            Exporter CSV
          </button>
        )}
      </div>

      {data.rows.length === 0 ? (
        <EmptyState
          title="Aucun enseignant sur ce filtre"
          hint="Décochez « Vacataires uniquement » ou renseignez le type de contrat dans la fiche enseignant."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                <th className="py-2 pr-3 font-medium">Enseignant</th>
                <th className="py-2 pr-3 font-medium">Contrat</th>
                <th className="py-2 pr-3 text-right font-medium">Heures confirmées</th>
                <th className="py-2 pr-3 text-right font-medium">À confirmer (sans log)</th>
                <th className="py-2 pr-3 text-right font-medium">Annulées</th>
                <th className="py-2 text-right font-medium">Remplacements</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.teacherId} className="border-b border-[var(--border)]">
                  <td className="py-2 pr-3 font-medium">{r.teacherName}</td>
                  <td className="py-2 pr-3">
                    {r.employmentType ? EMPLOYMENT_TYPE_LABEL[r.employmentType as EmploymentType] : '—'}
                  </td>
                  <td className="py-2 pr-3 text-right font-mono">
                    <Badge tone="success">{r.confirmedHours} h ({r.confirmedSessions})</Badge>
                  </td>
                  <td className="py-2 pr-3 text-right font-mono">
                    {r.unconfirmedSessions > 0 ? (
                      <Badge tone="warning">{r.unconfirmedHours} h ({r.unconfirmedSessions})</Badge>
                    ) : (
                      <span className="text-[var(--muted)]">0 h</span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-right font-mono text-[var(--muted)]">{r.canceledSessions}</td>
                  <td className="py-2 text-right font-mono text-[var(--muted)]">{r.substitutedInSessions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
