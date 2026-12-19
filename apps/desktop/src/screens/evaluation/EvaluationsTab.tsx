import { useState, type FormEvent } from 'react'
import {
  Badge,
  buttonClass,
  dangerLinkClass,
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
import {
  EVALUATION_TYPE_LABEL,
  GRADE_STATUS_LABEL,
  type EvaluationType,
  type GradeStatus,
} from '../../lib/evaluationLot5'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type EvaluationRow = DataOf<Api['getEvaluationsAction']>[number]

/** Évaluations par classe/période, verrouillage, et tiroir de saisie des notes par élève. */
export function EvaluationsTab({
  api,
  academicYearId,
  classrooms,
  subjects,
}: {
  api: Api
  academicYearId: string | null
  classrooms: { id: string; name: string }[]
  subjects: { id: string; name: string }[]
}) {
  const terms = useApiData(
    () => (academicYearId ? api.getTermsAction(academicYearId) : Promise.resolve(null)),
    [api, academicYearId],
  )
  const termRows = dataOf(terms.result) ?? []

  const [classroomId, setClassroomId] = useState('')
  const [termId, setTermId] = useState('')
  const evaluations = useApiData(
    () =>
      api.getEvaluationsAction({
        ...(classroomId ? { classroomId } : {}),
        ...(termId ? { termId } : {}),
      }),
    [api, classroomId, termId],
  )
  const writer = useActionRunner()

  const [form, setForm] = useState({
    classroomId: '',
    subjectId: '',
    termId: '',
    type: 'DEVOIR' as EvaluationType,
    title: '',
    coefficient: '1',
    maxScore: '20',
    heldAt: new Date().toISOString().slice(0, 10),
  })
  const [openEval, setOpenEval] = useState<EvaluationRow | null>(null)

  const rows = dataOf(evaluations.result)
  if (evaluations.offline) return <OfflineNotice onRetry={evaluations.reload} />
  if (!rows) return <LoadingList rows={4} />

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(async () => {
      expectData(
        await api.createEvaluationAction({
          classroomId: form.classroomId,
          subjectId: form.subjectId,
          termId: form.termId,
          type: form.type,
          title: form.title.trim() || null,
          coefficient: Number(form.coefficient),
          maxScore: Number(form.maxScore),
          heldAt: form.heldAt || null,
        }),
      )
    }, 'Évaluation créée')
    if (done) {
      setForm((f) => ({ ...f, title: '' }))
      evaluations.reload()
    }
  }

  async function toggleLock(ev: EvaluationRow) {
    const done = await writer.run(async () => {
      expectData(
        ev.isLocked
          ? await api.unlockEvaluationAction({ evaluationId: ev.id })
          : await api.lockEvaluationAction({ evaluationId: ev.id }),
      )
    }, ev.isLocked ? 'Évaluation déverrouillée' : 'Évaluation verrouillée')
    if (done) evaluations.reload()
  }

  async function remove(evaluationId: string) {
    const done = await writer.run(async () => {
      expectData(await api.removeEvaluationAction({ evaluationId }))
    }, 'Évaluation supprimée')
    if (done) evaluations.reload()
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-4">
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
          <Field label="Matière">
            <select
              className={selectClass}
              value={form.subjectId}
              onChange={(e) => setForm((f) => ({ ...f, subjectId: e.target.value }))}
              required
            >
              <option value="">Choisir…</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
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
          <Field label="Type">
            <select
              className={selectClass}
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as EvaluationType }))}
            >
              {Object.entries(EVALUATION_TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Intitulé (optionnel)">
            <input
              className={inputClass}
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="Devoir n°1"
            />
          </Field>
          <Field label="Barème (/20, /10…)">
            <input
              className={inputClass}
              type="number"
              min={1}
              step={1}
              value={form.maxScore}
              onChange={(e) => setForm((f) => ({ ...f, maxScore: e.target.value }))}
              required
            />
          </Field>
          <Field label="Coefficient">
            <input
              className={inputClass}
              type="number"
              min={0.5}
              step={0.5}
              value={form.coefficient}
              onChange={(e) => setForm((f) => ({ ...f, coefficient: e.target.value }))}
              required
            />
          </Field>
          <Field label="Date">
            <input
              className={inputClass}
              type="date"
              value={form.heldAt}
              onChange={(e) => setForm((f) => ({ ...f, heldAt: e.target.value }))}
            />
          </Field>
        </div>

        <FormError message={writer.error} />

        <button
          className={buttonClass}
          disabled={writer.busy || !form.classroomId || !form.subjectId || !form.termId}
        >
          {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
          Créer l’évaluation
        </button>
      </form>

      <section className="space-y-4 border-t border-[var(--border)] pt-6">
        <div className="flex flex-wrap items-center gap-3">
          <select
            className={`${selectClass} !h-8 !w-44`}
            value={classroomId}
            onChange={(e) => setClassroomId(e.target.value)}
            aria-label="Filtrer par classe"
          >
            <option value="">Toutes les classes</option>
            {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select
            className={`${selectClass} !h-8 !w-44`}
            value={termId}
            onChange={(e) => setTermId(e.target.value)}
            aria-label="Filtrer par période"
          >
            <option value="">Toutes les périodes</option>
            {termRows.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon="book"
            title="Aucune évaluation"
            hint="Créez une interrogation, un devoir ou une composition ci-dessus pour saisir les notes."
          />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--muted)]">
                <th className="py-2 font-normal">Évaluation</th>
                <th className="font-normal">Classe · Période</th>
                <th className="font-normal">Barème / Coeff</th>
                <th className="font-normal">Notes</th>
                <th className="font-normal">État</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((ev) => (
                <tr key={ev.id} className="border-t border-[var(--border)]">
                  <td className="py-2">
                    <span className="font-medium">{ev.subject.name}</span>{' '}
                    <span className="text-[var(--muted)]">
                      · {EVALUATION_TYPE_LABEL[ev.type as EvaluationType]}
                      {ev.title ? ` (${ev.title})` : ''}
                    </span>
                    {ev.heldAt && <span className="block text-xs text-[var(--muted)]">{formatIsoDate(ev.heldAt)}</span>}
                  </td>
                  <td>{ev.classroom.name} · {ev.term.name}</td>
                  <td className="tabular-nums text-[var(--muted)]">/{ev.maxScore} · ×{ev.coefficient}</td>
                  <td className="tabular-nums">{ev._count.grades}</td>
                  <td>{ev.isLocked ? <Badge tone="warning">Verrouillée</Badge> : <Badge tone="success">Ouverte</Badge>}</td>
                  <td className="text-right">
                    <span className="inline-flex items-center gap-3">
                      <button type="button" className={linkButtonClass} onClick={() => setOpenEval(ev)}>
                        Notes
                      </button>
                      <button type="button" className={linkButtonClass} disabled={writer.busy} onClick={() => toggleLock(ev)}>
                        {ev.isLocked ? 'Déverrouiller' : 'Verrouiller'}
                      </button>
                      {!ev.isLocked && (
                        <button type="button" className={dangerLinkClass} disabled={writer.busy} onClick={() => remove(ev.id)}>
                          Supprimer
                        </button>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {openEval && (
        <GradesDrawer
          api={api}
          evaluation={openEval}
          onClose={() => setOpenEval(null)}
          onChanged={evaluations.reload}
        />
      )}
    </div>
  )
}

function GradesDrawer({
  api,
  evaluation,
  onClose,
  onChanged,
}: {
  api: Api
  evaluation: EvaluationRow
  onClose: () => void
  onChanged: () => void
}) {
  const enrollments = useApiData(() => api.getEnrollmentsAction(evaluation.classroomId), [api, evaluation.classroomId])
  const grades = useApiData(() => api.getGradesByEvaluationAction(evaluation.id), [api, evaluation.id])
  const writer = useActionRunner()

  const activeEnrollments = (dataOf(enrollments.result) ?? []).filter((e) => !e.leftAt)
  const gradeRows = dataOf(grades.result) ?? []
  const gradeByEnrollment = new Map(gradeRows.map((g) => [g.enrollmentId, g]))

  const [drafts, setDrafts] = useState<Record<string, { status: GradeStatus; score: string; remark: string }>>({})

  function currentDraft(enrollmentId: string) {
    if (drafts[enrollmentId]) return drafts[enrollmentId]
    const existing = gradeByEnrollment.get(enrollmentId)
    return {
      status: (existing?.status as GradeStatus | undefined) ?? 'GRADED',
      score: existing?.score !== null && existing?.score !== undefined ? String(existing.score) : '',
      remark: existing?.remark ?? '',
    }
  }

  function updateDraft(enrollmentId: string, patch: Partial<{ status: GradeStatus; score: string; remark: string }>) {
    const base = currentDraft(enrollmentId)
    setDrafts((d) => ({ ...d, [enrollmentId]: { ...base, ...patch } }))
  }

  async function save(enrollmentId: string) {
    const draft = currentDraft(enrollmentId)
    const score = draft.status === 'GRADED' ? (draft.score.trim() === '' ? null : Number(draft.score)) : null
    const done = await writer.run(async () => {
      expectData(
        await api.saveGradeAction({
          evaluationId: evaluation.id,
          enrollmentId,
          status: draft.status,
          score,
          remark: draft.remark.trim() || null,
        }),
      )
    }, 'Note enregistrée')
    if (done) {
      grades.reload()
      onChanged()
    }
  }

  return (
    <Drawer
      title={`${evaluation.subject.name} · ${evaluation.classroom.name}`}
      subtitle={`${EVALUATION_TYPE_LABEL[evaluation.type as EvaluationType]} · barème /${evaluation.maxScore}${evaluation.isLocked ? ' · Verrouillée' : ''}`}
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      {enr.student.lastName.toUpperCase()} {enr.student.firstName}
                    </span>
                    <span className="text-xs text-[var(--muted)]">{enr.student.matricule}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      className={`${selectClass} !h-8 !w-28`}
                      value={draft.status}
                      disabled={evaluation.isLocked || writer.busy}
                      onChange={(e) => updateDraft(enr.id, { status: e.target.value as GradeStatus })}
                    >
                      {Object.entries(GRADE_STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    {draft.status === 'GRADED' && (
                      <input
                        className={`${inputClass} !h-8 !w-24 tabular-nums`}
                        type="number"
                        min={0}
                        max={evaluation.maxScore}
                        step={0.25}
                        placeholder={`/${evaluation.maxScore}`}
                        disabled={evaluation.isLocked || writer.busy}
                        value={draft.score}
                        onChange={(e) => updateDraft(enr.id, { score: e.target.value })}
                      />
                    )}
                    <input
                      className={`${inputClass} !h-8 flex-1`}
                      placeholder="Remarque…"
                      disabled={evaluation.isLocked || writer.busy}
                      value={draft.remark}
                      onChange={(e) => updateDraft(enr.id, { remark: e.target.value })}
                    />
                    {!evaluation.isLocked && (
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
      </div>
    </Drawer>
  )
}
