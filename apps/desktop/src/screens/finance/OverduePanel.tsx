import { Badge, EmptyState, LoadingList, OfflineNotice, secondaryButtonClass, toast } from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import { downloadCsv } from '../../lib/exportTable'
import { formatAmount } from '../../lib/financeLot6'
import { getMessageTemplateById, renderMessageTemplate } from '../../lib/messageTemplates'
import { dataOf, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>

/** Échéances échues non soldées avec les responsables financiers à relancer. */
export function OverduePanel({ api }: { api: Api }) {
  const overdue = useApiData(() => api.getOverdueInstallmentsAction(), [api])

  const rows = dataOf(overdue.result)
  if (overdue.offline) return <OfflineNotice onRetry={overdue.reload} />
  if (!rows) return <LoadingList rows={4} />

  if (rows.length === 0) {
    return (
      <EmptyState
        icon="check"
        title="Aucune échéance en retard"
        hint="Toutes les échéances échues sont soldées, ou aucun échéancier n’est encore dépassé."
      />
    )
  }

  function exportOverdue() {
    if (!rows) return
    downloadCsv(
      `impayes-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Élève', 'Classe', 'Frais', 'Échéance', 'Date limite', 'Responsable financier', 'Reste dû'],
      rows.map((item) => {
        const studentName = [
          item.studentFee.enrollment.student.user.lastName?.toUpperCase(),
          item.studentFee.enrollment.student.user.firstName,
        ]
          .filter(Boolean)
          .join(' ')
        const payers = item.studentFee.enrollment.student.guardians
          .map((g) => [g.guardian.user.lastName, g.guardian.user.firstName].filter(Boolean).join(' '))
          .filter(Boolean)
          .join(', ')
        return [
          studentName,
          item.studentFee.enrollment.classroom.name,
          item.studentFee.feeStructure.name,
          item.label,
          formatIsoDate(item.dueDate),
          payers || 'Non renseigné',
          item.remaining,
        ]
      }),
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <button type="button" className={secondaryButtonClass} onClick={exportOverdue}>
          Exporter CSV
        </button>
      </div>
      <table className="w-full text-sm">
      <thead>
        <tr className="text-left text-[var(--muted)]">
          <th className="py-2 font-normal">Élève</th>
          <th className="font-normal">Frais · Échéance</th>
          <th className="font-normal">Date limite</th>
          <th className="font-normal">Responsable financier</th>
          <th className="text-right font-normal">Reste dû</th>
          <th className="text-right font-normal">Relance</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((item) => {
          const payers = item.studentFee.enrollment.student.guardians
            .map((g) => [g.guardian.user.lastName, g.guardian.user.firstName].filter(Boolean).join(' '))
            .filter(Boolean)
          return (
            <tr key={item.id} className="border-t border-[var(--border)]">
              <td className="py-2">
                <span className="font-medium">
                  {[item.studentFee.enrollment.student.user.lastName?.toUpperCase(), item.studentFee.enrollment.student.user.firstName].filter(Boolean).join(' ')}
                </span>
                <span className="ml-2 text-xs text-[var(--muted)]">{item.studentFee.enrollment.classroom.name}</span>
              </td>
              <td>{item.studentFee.feeStructure.name} · {item.label}</td>
              <td className="tabular-nums text-[var(--danger)]">{formatIsoDate(item.dueDate)}</td>
              <td className="text-[var(--muted)]">{payers.length > 0 ? payers.join(', ') : 'Non renseigné'}</td>
              <td className="text-right">
                <Badge tone="danger">{formatAmount(item.remaining)}</Badge>
              </td>
              <td className="text-right">
                <button
                  type="button"
                  className="text-xs text-[var(--accent)] hover:underline"
                  onClick={async () => {
                    const tpl = getMessageTemplateById('OVERDUE_REMINDER')
                    const msg = renderMessageTemplate(tpl.body, {
                      nom_eleve: [
                        item.studentFee.enrollment.student.user.lastName?.toUpperCase(),
                        item.studentFee.enrollment.student.user.firstName,
                      ]
                        .filter(Boolean)
                        .join(' '),
                      classe: item.studentFee.enrollment.classroom.name,
                      montant_du: formatAmount(item.remaining),
                      frais: `${item.studentFee.feeStructure.name} (${item.label})`,
                      echeance: formatIsoDate(item.dueDate),
                      ecole: 'Direction',
                    })
                    try {
                      await navigator.clipboard.writeText(msg)
                      toast('Message de relance copié')
                    } catch {
                      toast('Presse-papiers indisponible')
                    }
                  }}
                >
                  Copier relance
                </button>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
    </div>
  )
}
