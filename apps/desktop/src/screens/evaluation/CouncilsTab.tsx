import { useState, type FormEvent } from 'react'
import { DocumentAttachmentsPanel } from '../documents/DocumentAttachmentsPanel'
import {
  Badge,
  buttonClass,
  Drawer,
  EmptyState,
  Field,
  FormError,
  Icon,
  inputClass,
  linkButtonClass,
  LoadingList,
  OfflineNotice,
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import { COUNCIL_DISTINCTION_LABEL, type CouncilDistinction } from '../../lib/evaluationLot5'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type CouncilRow = DataOf<Api['getClassCouncilsAction']>[number]

/** Conseils de classe par (classe × période), clôture / réouverture et décisions par élève. */
export function CouncilsTab({
  api,
  academicYearId,
  classrooms,
}: {
  api: Api
  academicYearId: string | null
  classrooms: { id: string; name: string }[]
}) {
  const terms = useApiData(
    () => (academicYearId ? api.getTermsAction(academicYearId) : Promise.resolve(null)),
    [api, academicYearId],
  )
  const termRows = dataOf(terms.result) ?? []

  const [termFilter, setTermFilter] = useState('')
  const councils = useApiData(
    () => api.getClassCouncilsAction(termFilter || undefined),
    [api, termFilter],
  )
  const writer = useActionRunner()

  const [form, setForm] = useState({
    classroomId: '',
    termId: '',
    heldAt: new Date().toISOString().slice(0, 10),
    minutes: '',
  })
  const [openCouncil, setOpenCouncil] = useState<CouncilRow | null>(null)

  const rows = dataOf(councils.result)
  if (councils.offline) return <OfflineNotice onRetry={councils.reload} />
  if (!rows) return <LoadingList rows={4} />

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(async () => {
      expectData(
        await api.createClassCouncilAction({
          classroomId: form.classroomId,
          termId: form.termId,
          heldAt: form.heldAt || null,
          minutes: form.minutes.trim() || null,
        }),
      )
    }, 'Conseil créé')
    if (done) {
      setForm((f) => ({ ...f, minutes: '' }))
      councils.reload()
    }
  }

  async function toggleClosed(council: CouncilRow) {
    const done = await writer.run(async () => {
      expectData(
        council.isClosed
          ? await api.reopenClassCouncilAction({ councilId: council.id })
          : await api.closeClassCouncilAction({ councilId: council.id }),
      )
    }, council.isClosed ? 'Conseil rouvert' : 'Conseil clôturé — bulletins publiables')
    if (done) councils.reload()
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Classe">
            <select
              className={selectClass}
              value={form.classroomId}
              onChange={(e) => setForm((f) => ({ ...f, classroomId: e.target.value }))}
              required
            >
              <option value="">Choisir…</option>
              {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Période">
            <select
              className={selectClass}
              value={form.termId}
              onChange={(e) => setForm((f) => ({ ...f, termId: e.target.value }))}
              required
            >
              <option value="">Choisir…</option>
              {termRows.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          <Field label="Date de séance">
            <input
              className={inputClass}
              type="date"
              value={form.heldAt}
              onChange={(e) => setForm((f) => ({ ...f, heldAt: e.target.value }))}
            />
          </Field>
        </div>
        <Field label="Procès-verbal (optionnel)">
          <input
            className={inputClass}
            value={form.minutes}
            onChange={(e) => setForm((f) => ({ ...f, minutes: e.target.value }))}
          />
        </Field>
        <FormError message={writer.error} />
        <button className={buttonClass} disabled={writer.busy || !form.classroomId || !form.termId}>
          {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
          Ouvrir un conseil
        </button>
      </form>

      <section className="space-y-4 border-t border-[var(--border)] pt-6">
        <select
          className={`${selectClass} !h-8 !w-44`}
          value={termFilter}
          onChange={(e) => setTermFilter(e.target.value)}
          aria-label="Filtrer par période"
        >
          <option value="">Toutes les périodes</option>
          {termRows.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>

        {rows.length === 0 ? (
          <EmptyState
            icon="users"
            title="Aucun conseil de classe"
            hint="Ouvrez puis clôturez le conseil d’une classe pour autoriser la publication des bulletins de la période."
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--muted)]">
                <th className="py-2 font-normal">Classe</th>
                <th className="font-normal">Période</th>
                <th className="font-normal">Date</th>
                <th className="font-normal">Décisions</th>
                <th className="font-normal">Statut</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-t border-[var(--border)]">
                  <td className="py-2 font-medium">{c.classroom.name}</td>
                  <td>{c.term.name}</td>
                  <td className="tabular-nums text-[var(--muted)]">{c.heldAt ? formatIsoDate(c.heldAt) : '—'}</td>
                  <td className="tabular-nums">{c._count.decisions}</td>
                  <td>{c.isClosed ? <Badge tone="success">Clôturé</Badge> : <Badge tone="warning">En cours</Badge>}</td>
                  <td className="text-right">
                    <span className="inline-flex items-center gap-3">
                      <button type="button" className={linkButtonClass} onClick={() => setOpenCouncil(c)}>
                        Décisions
                      </button>
                      <button type="button" className={linkButtonClass} disabled={writer.busy} onClick={() => toggleClosed(c)}>
                        {c.isClosed ? 'Rouvrir' : 'Clôturer'}
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {openCouncil && (
        <CouncilDecisionsDrawer
          api={api}
          council={openCouncil}
          onClose={() => setOpenCouncil(null)}
          onChanged={councils.reload}
        />
      )}
    </div>
  )
}

function CouncilDecisionsDrawer({
  api,
  council,
  onClose,
  onChanged,
}: {
  api: Api
  council: CouncilRow
  onClose: () => void
  onChanged: () => void
}) {
  const enrollments = useApiData(() => api.getEnrollmentsAction(council.classroomId), [api, council.classroomId])
  const decisions = useApiData(() => api.getCouncilDecisionsAction(council.id), [api, council.id])
  const writer = useActionRunner()

  const activeEnrollments = (dataOf(enrollments.result) ?? []).filter((e) => !e.leftAt)
  const decisionByEnrollment = new Map((dataOf(decisions.result) ?? []).map((d) => [d.enrollmentId, d]))

  const [drafts, setDrafts] = useState<Record<string, { distinction: string; appreciation: string }>>({})

  function currentDraft(enrollmentId: string) {
    if (drafts[enrollmentId]) return drafts[enrollmentId]
    const existing = decisionByEnrollment.get(enrollmentId)
    return {
      distinction: existing?.distinction ?? '',
      appreciation: existing?.appreciation ?? '',
    }
  }

  function updateDraft(enrollmentId: string, patch: Partial<{ distinction: string; appreciation: string }>) {
    const base = currentDraft(enrollmentId)
    setDrafts((d) => ({ ...d, [enrollmentId]: { ...base, ...patch } }))
  }

  async function save(enrollmentId: string) {
    const draft = currentDraft(enrollmentId)
    const done = await writer.run(async () => {
      expectData(
        await api.saveCouncilDecisionAction({
          councilId: council.id,
          enrollmentId,
          distinction: (draft.distinction || null) as CouncilDistinction | null,
          appreciation: draft.appreciation.trim() || null,
        }),
      )
    }, 'Décision enregistrée')
    if (done) {
      decisions.reload()
      onChanged()
    }
  }

  return (
    <Drawer
      title={`Conseil · ${council.classroom.name}`}
      subtitle={`${council.term.name}${council.isClosed ? ' · Clôturé' : ''}`}
      onClose={onClose}
    >
      <div className="space-y-4">
        <FormError message={writer.error} />
        {activeEnrollments.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Aucun élève inscrit dans cette classe.</p>
        ) : (
          <ul className="divide-y divide-[var(--border)] text-sm">
            {activeEnrollments.map((enr) => {
              const draft = currentDraft(enr.id)
              return (
                <li key={enr.id} className="space-y-2 py-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">
                      {enr.student.lastName.toUpperCase()} {enr.student.firstName}
                    </span>
                    <span className="text-xs text-[var(--muted)]">{enr.student.matricule}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      className={`${selectClass} !h-8 !w-44`}
                      value={draft.distinction}
                      disabled={council.isClosed || writer.busy}
                      onChange={(e) => updateDraft(enr.id, { distinction: e.target.value })}
                    >
                      <option value="">Aucune distinction</option>
                      {Object.entries(COUNCIL_DISTINCTION_LABEL).map(([v, l]) => (
                        <option key={v} value={v}>{l}</option>
                      ))}
                    </select>
                    <input
                      className={`${inputClass} !h-8 flex-1`}
                      placeholder="Appréciation générale…"
                      disabled={council.isClosed || writer.busy}
                      value={draft.appreciation}
                      onChange={(e) => updateDraft(enr.id, { appreciation: e.target.value })}
                    />
                    {!council.isClosed && (
                      <button
                        type="button"
                        className={`${secondaryButtonClass} !h-8 !px-3`}
                        disabled={writer.busy}
                        onClick={() => save(enr.id)}
                      >
                        OK
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <div className="border-t border-[var(--border)] pt-4">
          <DocumentAttachmentsPanel api={api} resourceType="CLASS_COUNCIL" resourceId={council.id} types={['PEDAGOGY', 'GENERAL']} title="Procès-verbal et pièces" />
        </div>
      </div>
    </Drawer>
  )
}
