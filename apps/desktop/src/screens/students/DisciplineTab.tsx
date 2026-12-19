import { useState, type FormEvent } from 'react'
import { DocumentAttachmentsPanel } from '../documents/DocumentAttachmentsPanel'
import {
  Badge,
  buttonClass,
  dangerLinkClass,
  EmptyState,
  Field,
  FormError,
  Icon,
  inputClass,
  LoadingList,
  OfflineNotice,
  ReusableDialog,
  secondaryButtonClass,
  selectClass,
  Spinner,
  type Tone,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type Severity = 'MINOR' | 'MAJOR' | 'CRITICAL'
type SanctionType =
  | 'WARNING'
  | 'DETENTION'
  | 'WRITTEN_WARNING'
  | 'BLAME'
  | 'TEMPORARY_EXCLUSION'
  | 'PERMANENT_EXCLUSION'

const SEVERITY_LABEL: Record<Severity, string> = {
  MINOR: 'Mineur',
  MAJOR: 'Majeur',
  CRITICAL: 'Grave',
}

const SEVERITY_TONE: Record<Severity, Tone> = {
  MINOR: 'neutral',
  MAJOR: 'warning',
  CRITICAL: 'danger',
}

const SANCTION_LABEL: Record<SanctionType, string> = {
  WARNING: 'Avertissement oral',
  DETENTION: 'Retenue',
  WRITTEN_WARNING: 'Avertissement écrit',
  BLAME: 'Blâme',
  TEMPORARY_EXCLUSION: 'Exclusion temporaire',
  PERMANENT_EXCLUSION: 'Exclusion définitive',
}

/** Incidents & sanctions disciplinaires (permission DISICPLINE R3, soft delete + audit). */
export function DisciplineTab({ api }: { api: Api }) {
  const incidents = useApiData(() => api.getDisciplineIncidentsAction(), [api])
  const sanctions = useApiData(() => api.getDisciplineSanctionsAction(), [api])
  const enrollments = useApiData(() => api.getEnrollmentsAction(), [api])
  const writer = useActionRunner()

  const [form, setForm] = useState({
    enrollmentId: '',
    occurredAt: new Date().toISOString().slice(0, 10),
    category: '',
    severity: 'MINOR' as Severity,
    description: '',
  })
  const [sanctionIncidentId, setSanctionIncidentId] = useState<string | null>(null)
  const [attaching, setAttaching] = useState<{ id: string; label: string } | null>(null)
  const [sanctionForm, setSanctionForm] = useState({
    type: 'WARNING' as SanctionType,
    startDate: '',
    endDate: '',
    note: '',
  })

  if (incidents.offline || sanctions.offline) {
    return <OfflineNotice onRetry={() => { incidents.reload(); sanctions.reload() }} />
  }

  const incidentRows = dataOf(incidents.result)
  const sanctionRows = dataOf(sanctions.result) ?? []
  const enrollmentRows = dataOf(enrollments.result) ?? []
  if (!incidentRows) return <LoadingList rows={4} />

  async function submitIncident(event: FormEvent) {
    event.preventDefault()
    const ok = await writer.run(async () => {
      expectData(
        await api.createDisciplineIncidentAction({
          enrollmentId: form.enrollmentId,
          occurredAt: form.occurredAt,
          category: form.category,
          severity: form.severity,
          description: form.description,
        }),
      )
    }, 'Incident enregistré')
    if (ok) {
      setForm((f) => ({ ...f, category: '', description: '' }))
      incidents.reload()
    }
  }

  async function submitSanction(event: FormEvent) {
    event.preventDefault()
    if (!sanctionIncidentId) return
    const ok = await writer.run(async () => {
      expectData(
        await api.createDisciplineSanctionAction({
          incidentId: sanctionIncidentId,
          type: sanctionForm.type,
          startDate: sanctionForm.startDate || null,
          endDate: sanctionForm.endDate || null,
          note: sanctionForm.note.trim() || null,
        }),
      )
    }, 'Sanction prononcée')
    if (ok) {
      setSanctionIncidentId(null)
      setSanctionForm({ type: 'WARNING', startDate: '', endDate: '', note: '' })
      sanctions.reload()
      incidents.reload()
    }
  }

  async function removeIncident(id: string) {
    const ok = await writer.run(async () => {
      expectData(await api.removeDisciplineIncidentAction({ incidentId: id }))
    }, 'Incident archivé')
    if (ok) incidents.reload()
  }

  async function notifyGuardian(sanctionId: string) {
    const ok = await writer.run(async () => {
      expectData(await api.markSanctionGuardianNotifiedAction({ sanctionId }))
    }, 'Notification tuteur enregistrée')
    if (ok) sanctions.reload()
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submitIncident} className="space-y-4 border-b border-[var(--border)] pb-6">
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Élève (inscription active)">
            <select
              className={selectClass}
              value={form.enrollmentId}
              onChange={(e) => setForm((f) => ({ ...f, enrollmentId: e.target.value }))}
              required
            >
              <option value="">Choisir un élève…</option>
              {enrollmentRows.map((enr) => (
                <option key={enr.id} value={enr.id}>
                  {enr.student.lastName.toUpperCase()} {enr.student.firstName} · {enr.classroom.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Date">
            <input
              className={inputClass}
              type="date"
              value={form.occurredAt}
              onChange={(e) => setForm((f) => ({ ...f, occurredAt: e.target.value }))}
              required
            />
          </Field>
          <Field label="Catégorie">
            <input
              className={inputClass}
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              placeholder="Retards répétés, comportement…"
              required
            />
          </Field>
          <Field label="Gravité">
            <select
              className={selectClass}
              value={form.severity}
              onChange={(e) => setForm((f) => ({ ...f, severity: e.target.value as Severity }))}
            >
              {Object.entries(SEVERITY_LABEL).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Description factuelle">
          <input
            className={inputClass}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            required
          />
        </Field>
        {!sanctionIncidentId && <FormError message={writer.error} />}
        <button className={buttonClass} disabled={writer.busy || !form.enrollmentId}>
          {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
          Déclarer l’incident
        </button>
      </form>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
          Incidents enregistrés ({incidentRows.length})
        </h3>
        {incidentRows.length === 0 ? (
          <EmptyState title="Aucun incident disciplinaire" />
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                <th className="py-2 pr-3 font-medium">Date</th>
                <th className="py-2 pr-3 font-medium">Élève</th>
                <th className="py-2 pr-3 font-medium">Catégorie</th>
                <th className="py-2 pr-3 font-medium">Gravité</th>
                <th className="py-2 pr-3 font-medium">Description</th>
                <th className="py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {incidentRows.map((inc) => (
                <tr key={inc.id} className="border-b border-[var(--border)]">
                  <td className="py-2 pr-3 font-mono">{formatIsoDate(inc.occurredAt)}</td>
                  <td className="py-2 pr-3 font-medium">
                    {inc.enrollment.student.user.lastName.toUpperCase()} {inc.enrollment.student.user.firstName}{' '}
                    <span className="text-[var(--muted)]">({inc.enrollment.classroom.name})</span>
                  </td>
                  <td className="py-2 pr-3">{inc.category}</td>
                  <td className="py-2 pr-3">
                    <Badge tone={SEVERITY_TONE[inc.severity as Severity]}>
                      {SEVERITY_LABEL[inc.severity as Severity] ?? inc.severity}
                    </Badge>
                  </td>
                  <td className="py-2 pr-3 text-[var(--muted)]">{inc.description}</td>
                  <td className="py-2 text-right">
                    <div className="inline-flex gap-3">
                      <button
                        type="button"
                        className="text-[var(--accent)] hover:underline"
                        onClick={() => setSanctionIncidentId(inc.id)}
                      >
                        Sanctionner
                      </button>
                      <button
                        type="button"
                        className="text-[var(--accent)] hover:underline"
                        onClick={() => setAttaching({ id: inc.id, label: `${inc.enrollment.student.user.lastName.toUpperCase()} ${inc.enrollment.student.user.firstName} · ${inc.category}` })}
                      >
                        Pièces
                      </button>
                      <button
                        type="button"
                        className={dangerLinkClass}
                        onClick={() => removeIncident(inc.id)}
                      >
                        Archiver
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
          Sanctions ({sanctionRows.length})
        </h3>
        {sanctionRows.length === 0 ? (
          <EmptyState title="Aucune sanction" />
        ) : (
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                <th className="py-2 pr-3 font-medium">Type</th>
                <th className="py-2 pr-3 font-medium">Période</th>
                <th className="py-2 pr-3 font-medium">Note</th>
                <th className="py-2 pr-3 font-medium">Tuteur notifié</th>
                <th className="py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {sanctionRows.map((s) => (
                <tr key={s.id} className="border-b border-[var(--border)]">
                  <td className="py-2 pr-3 font-medium">{SANCTION_LABEL[s.type as SanctionType] ?? s.type}</td>
                  <td className="py-2 pr-3 font-mono">
                    {s.startDate ? formatIsoDate(s.startDate) : '—'}
                    {s.endDate ? ` → ${formatIsoDate(s.endDate)}` : ''}
                  </td>
                  <td className="py-2 pr-3 text-[var(--muted)]">{s.note || '—'}</td>
                  <td className="py-2 pr-3">
                    <Badge tone={s.notifiedGuardianAt ? 'success' : 'warning'}>
                      {s.notifiedGuardianAt ? formatIsoDate(s.notifiedGuardianAt) : 'Non notifié'}
                    </Badge>
                  </td>
                  <td className="py-2 text-right">
                    {!s.notifiedGuardianAt && (
                      <button
                        type="button"
                        className="text-[var(--accent)] hover:underline"
                        onClick={() => notifyGuardian(s.id)}
                      >
                        Marquer notifié
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <ReusableDialog
        open={Boolean(attaching)}
        title={attaching ? `Pièces · ${attaching.label}` : 'Pièces'}
        onClose={() => setAttaching(null)}
      >
        <div className="mx-auto max-w-2xl pt-6">
          {attaching && <DocumentAttachmentsPanel api={api} resourceType="DISCIPLINE_INCIDENT" resourceId={attaching.id} types={['DISCIPLINE']} />}
        </div>
      </ReusableDialog>

      <ReusableDialog
        open={Boolean(sanctionIncidentId)}
        onClose={() => !writer.busy && setSanctionIncidentId(null)}
        closeDisabled={writer.busy}
        title="Prononcer une sanction"
      >
        <form onSubmit={submitSanction} className="space-y-4">
          <Field label="Type de sanction">
            <select
              className={selectClass}
              value={sanctionForm.type}
              onChange={(e) => setSanctionForm((f) => ({ ...f, type: e.target.value as SanctionType }))}
            >
              {Object.entries(SANCTION_LABEL).map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Début (optionnel)">
              <input
                className={inputClass}
                type="date"
                value={sanctionForm.startDate}
                onChange={(e) => setSanctionForm((f) => ({ ...f, startDate: e.target.value }))}
              />
            </Field>
            <Field label="Fin (optionnel)">
              <input
                className={inputClass}
                type="date"
                value={sanctionForm.endDate}
                onChange={(e) => setSanctionForm((f) => ({ ...f, endDate: e.target.value }))}
              />
            </Field>
          </div>
          <Field label="Commentaire (optionnel)">
            <input
              className={inputClass}
              value={sanctionForm.note}
              onChange={(e) => setSanctionForm((f) => ({ ...f, note: e.target.value }))}
            />
          </Field>
          <FormError message={writer.error} />
          <div className="flex justify-end gap-2">
            <button type="button" className={secondaryButtonClass} onClick={() => setSanctionIncidentId(null)}>
              Annuler
            </button>
            <button className={buttonClass} disabled={writer.busy}>Enregistrer</button>
          </div>
        </form>
      </ReusableDialog>
    </div>
  )
}
