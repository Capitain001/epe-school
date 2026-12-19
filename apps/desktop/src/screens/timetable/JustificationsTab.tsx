import { useState, type FormEvent } from 'react'
import { DocumentAttachmentsPanel } from '../documents/DocumentAttachmentsPanel'
import {
  Badge,
  Banner,
  buttonClass,
  dangerLinkClass,
  EmptyState,
  Field,
  FormError,
  Icon,
  inputClass,
  linkButtonClass,
  LoadingList,
  OfflineNotice,
  ReusableDialog,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import {
  JUSTIFICATION_STATUS_LABEL,
  JUSTIFICATION_STATUS_TONE,
  type JustificationStatus,
} from '../../lib/timetableLot3'
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>

/** Justifications d'absences : dépôt et approbation atomique (passe les pointages à justified = true). */
export function JustificationsTab({ api }: { api: Api }) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | JustificationStatus>('PENDING')
  const justifications = useApiData(
    () => api.getAbsenceJustificationsAction(statusFilter === 'ALL' ? undefined : statusFilter),
    [api, statusFilter],
  )
  const students = useApiData(() => api.getStudentsAction(), [api])
  const writer = useActionRunner()

  const today = new Date().toISOString().slice(0, 10)
  const [form, setForm] = useState({ enrollmentId: '', fromDate: today, toDate: today, reason: '' })
  const [approvedInfo, setApprovedInfo] = useState<string | null>(null)
  const [attaching, setAttaching] = useState<{ id: string; label: string } | null>(null)

  const rows = dataOf(justifications.result)
  const enrolledStudents = (dataOf(students.result) ?? []).filter((s) => s.enrollments.length > 0)

  if (justifications.offline) return <OfflineNotice onRetry={justifications.reload} />
  if (!rows) return <LoadingList rows={4} />

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(async () => {
      expectData(
        await api.createAbsenceJustificationAction({
          enrollmentId: form.enrollmentId,
          fromDate: form.fromDate,
          toDate: form.toDate,
          reason: form.reason,
        }),
      )
    }, 'Justification déposée')
    if (done) {
      setForm({ enrollmentId: '', fromDate: today, toDate: today, reason: '' })
      justifications.reload()
    }
  }

  async function decide(justificationId: string, decision: 'APPROVED' | 'REJECTED') {
    let count = 0
    const done = await writer.run(async () => {
      const res = expectData(
        await api.reviewAbsenceJustificationAction({
          justificationId,
          data: { decision },
        }),
      )
      count = res.justifiedCount
    }, decision === 'APPROVED' ? 'Justification approuvée' : 'Justification refusée')
    if (done) {
      setApprovedInfo(
        decision === 'APPROVED'
          ? `${count} pointage${count > 1 ? 's' : ''} passé${count > 1 ? 's' : ''} à justifié.`
          : null,
      )
      justifications.reload()
    }
  }

  return (
    <div className="space-y-8">
      {approvedInfo && <Banner tone="success">{approvedInfo}</Banner>}

      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Élève (inscription active)">
            <select
              className={selectClass}
              value={form.enrollmentId}
              onChange={(e) => setForm((f) => ({ ...f, enrollmentId: e.target.value }))}
              required
            >
              <option value="">Choisir…</option>
              {enrolledStudents.map((s) => (
                <option key={s.enrollments[0]!.id} value={s.enrollments[0]!.id}>
                  {s.lastName.toUpperCase()} {s.firstName} ({s.enrollments[0]!.classroom.name})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Du">
            <input
              className={inputClass}
              type="date"
              value={form.fromDate}
              onChange={(e) => setForm((f) => ({ ...f, fromDate: e.target.value }))}
              required
            />
          </Field>
          <Field label="Au">
            <input
              className={inputClass}
              type="date"
              value={form.toDate}
              onChange={(e) => setForm((f) => ({ ...f, toDate: e.target.value }))}
              required
            />
          </Field>
          <Field label="Motif">
            <input
              className={inputClass}
              value={form.reason}
              onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
              required
            />
          </Field>
        </div>

        <FormError message={writer.error} />

        <button className={buttonClass} disabled={writer.busy || !form.enrollmentId || !form.reason.trim()}>
          {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
          Déposer la justification
        </button>
      </form>

      <section className="space-y-4 border-t border-[var(--border)] pt-6">
        <div className="flex items-center gap-3">
          <select
            className={`${selectClass} !h-8 !w-44`}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | JustificationStatus)}
            aria-label="Statut justification"
          >
            <option value="ALL">Tous les statuts</option>
            {Object.entries(JUSTIFICATION_STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
          <span className="text-sm text-[var(--muted)]">{rows.length} demande{rows.length > 1 ? 's' : ''}</span>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon="check"
            title="Aucune demande de justification"
            hint="L’approbation d’une demande passe automatiquement les absences et retards de la période à « justifié »."
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--muted)]">
                <th className="py-2 font-normal">Élève</th>
                <th className="font-normal">Période</th>
                <th className="font-normal">Motif</th>
                <th className="font-normal">Statut</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((j) => (
                <tr key={j.id} className="border-t border-[var(--border)]">
                  <td className="py-2">
                    <span className="font-medium">
                      {[j.enrollment.student.user.lastName?.toUpperCase(), j.enrollment.student.user.firstName].filter(Boolean).join(' ')}
                    </span>
                    <span className="ml-2 text-xs text-[var(--muted)]">{j.enrollment.classroom.name}</span>
                  </td>
                  <td className="tabular-nums text-[var(--muted)]">
                    {formatIsoDate(j.fromDate)} → {formatIsoDate(j.toDate)}
                  </td>
                  <td>{j.reason}</td>
                  <td>
                    <Badge tone={JUSTIFICATION_STATUS_TONE[j.status as JustificationStatus]}>
                      {JUSTIFICATION_STATUS_LABEL[j.status as JustificationStatus]}
                    </Badge>
                  </td>
                  <td className="text-right">
                    <span className="inline-flex items-center gap-3">
                    <button
                      type="button"
                      className={linkButtonClass}
                      onClick={() => setAttaching({ id: j.id, label: [j.enrollment.student.user.lastName?.toUpperCase(), j.enrollment.student.user.firstName].filter(Boolean).join(' ') })}
                    >
                      Pièces
                    </button>
                    {j.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          className={linkButtonClass}
                          disabled={writer.busy}
                          onClick={() => decide(j.id, 'APPROVED')}
                        >
                          Approuver
                        </button>
                        <button
                          type="button"
                          className={dangerLinkClass}
                          disabled={writer.busy}
                          onClick={() => decide(j.id, 'REJECTED')}
                        >
                          Refuser
                        </button>
                      </>
                    )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <ReusableDialog
        open={Boolean(attaching)}
        title={attaching ? `Justificatifs · ${attaching.label}` : 'Justificatifs'}
        onClose={() => setAttaching(null)}
      >
        <div className="mx-auto max-w-2xl pt-6">
          {attaching && <DocumentAttachmentsPanel api={api} resourceType="ATTENDANCE_JUSTIFICATION" resourceId={attaching.id} types={['GENERAL', 'MEDICAL']} title="Justificatifs" />}
        </div>
      </ReusableDialog>

    </div>
  )
}
