// Section « Inscription & historique » de la fiche élève (Lot 7).
import { useState, type FormEvent } from 'react'
import {
  Badge,
  buttonClass,
  ConfirmDialog,
  dangerLinkClass,
  Field,
  FormError,
  Icon,
  inputClass,
  linkButtonClass,
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import { STUDENT_EXIT_REASON_LABEL, type StudentExitReason } from '../../lib/peopleLot2'
import {
  ENROLLMENT_STATUS_LABEL,
  MOVEMENT_TYPE_LABEL,
  splitCurrentAndPastEnrollments,
} from '../../lib/studentProfileView'
import { describeClassroomChoice } from '../../lib/studentsView'
import { expectData, useActionRunner, type DataOf } from '../../lib/useApiData'
import type { ClassroomChoice } from './StudentDrawer'

type Api = ReturnType<typeof createApi>
export type StudentEnrollmentItem = DataOf<Api['getStudentEnrollmentsAction']>[number]

export function StudentEnrollmentSection({
  api,
  studentId,
  studentLabel,
  enrollments,
  classrooms,
  hasYear,
  onChanged,
}: {
  api: Api
  studentId: string
  studentLabel: string
  enrollments: readonly StudentEnrollmentItem[]
  classrooms: readonly ClassroomChoice[]
  hasYear: boolean
  onChanged: () => void
}) {
  const writer = useActionRunner()
  const { current, history } = splitCurrentAndPastEnrollments(enrollments)
  const [targetClass, setTargetClass] = useState(current?.classroom.id ?? '')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)
  const [exitForm, setExitForm] = useState({
    reason: 'TRANSFER' as StudentExitReason,
    exitDate: new Date().toISOString().slice(0, 10),
    destinationSchool: '',
    note: '',
  })

  async function assign() {
    if (!targetClass) return
    const done = await writer.run(
      async () =>
        expectData(
          current
            ? await api.changeEnrollmentClassAction({ enrollmentId: current.id, data: { classroomId: targetClass } })
            : await api.createEnrollmentAction({ studentId, classroomId: targetClass }),
        ),
      current ? 'Classe modifiée' : 'Élève affecté à la classe',
    )
    if (done) onChanged()
  }

  async function withdraw() {
    if (!current) return
    const done = await writer.run(
      async () => expectData(await api.withdrawEnrollmentAction({ enrollmentId: current.id })),
      'Retiré de la classe',
    )
    setConfirmWithdraw(false)
    if (done) {
      setTargetClass('')
      onChanged()
    }
  }

  async function recordExit(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(
      async () =>
        expectData(
          await api.createStudentExitAction({
            studentId,
            reason: exitForm.reason,
            exitDate: exitForm.exitDate,
            destinationSchool: exitForm.destinationSchool.trim() || null,
            note: exitForm.note.trim() || null,
          }),
        ),
      'Sortie enregistrée',
    )
    if (done) {
      setExitOpen(false)
      onChanged()
    }
  }

  return (
    <div className="space-y-6">
      {/* Carte inscription en cours */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Inscription en cours</h3>
        {current ? (
          <div className="space-y-2 rounded-xs border border-[var(--border)] px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                {current.classroom.name}
                {current.classroom.series ? ` (${current.classroom.series.name})` : ''}
              </span>
              <div className="flex items-center gap-1.5">
                <Badge tone="success">En cours</Badge>
                {current.isRepeater && <Badge tone="warning">Redoublant</Badge>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-[var(--muted)]">
              <div>Année : <span className="text-[var(--foreground)]">{current.classroom.academicYear.name}</span></div>
              <div>Niveau : <span className="text-[var(--foreground)]">{current.classroom.gradeLevel.name}</span></div>
              <div>Date d’entrée : <span className="tabular-nums text-[var(--foreground)]">{formatIsoDate(current.enrolledAt)}</span></div>
              <div>Mouvement : <span className="text-[var(--foreground)]">{MOVEMENT_TYPE_LABEL[current.movementType] ?? current.movementType}</span></div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-[var(--muted)]">Aucune inscription en cours cette année (Sans classe).</p>
        )}

        {!hasYear ? (
          <p className="text-xs text-[var(--muted)]">Définissez d’abord l’année scolaire en cours pour affecter une classe.</p>
        ) : (
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-2">
              <select
                className={`${selectClass} flex-1`}
                value={targetClass}
                onChange={(e) => setTargetClass(e.target.value)}
                aria-label="Classe cible"
              >
                <option value="">Choisir une classe</option>
                {classrooms.map((c) => {
                  const { label, full } = describeClassroomChoice(c)
                  return (
                    <option key={c.id} value={c.id} disabled={full && c.id !== current?.classroom.id}>
                      {label}
                    </option>
                  )
                })}
              </select>
              <button
                type="button"
                className={secondaryButtonClass}
                onClick={assign}
                disabled={writer.busy || !targetClass || targetClass === current?.classroom.id}
              >
                {current ? 'Changer' : 'Affecter'}
              </button>
            </div>
            {current && (
              <button
                type="button"
                className={dangerLinkClass}
                onClick={() => setConfirmWithdraw(true)}
                disabled={writer.busy}
              >
                Retirer de la classe
              </button>
            )}
          </div>
        )}
      </section>

      {/* Historique dépliable */}
      <section className="space-y-3 border-t border-[var(--border)] pt-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            Historique de scolarité <Badge>{history.length}</Badge>
          </h3>
          {history.length > 0 && (
            <button
              type="button"
              className={linkButtonClass}
              onClick={() => setHistoryOpen((v) => !v)}
            >
              {historyOpen ? 'Replier' : 'Voir l’historique'}
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-[var(--muted)]">Aucune inscription antérieure enregistrée.</p>
        ) : (
          historyOpen && (
            <ul className="divide-y divide-[var(--border)] rounded-xs border border-[var(--border)] text-xs">
              {history.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                  <div>
                    <span className="font-medium text-[var(--foreground)]">
                      {item.classroom.academicYear.name} · {item.classroom.name}
                    </span>
                    <span className="block text-[var(--muted)] tabular-nums">
                      {MOVEMENT_TYPE_LABEL[item.movementType] ?? item.movementType} · Du {formatIsoDate(item.enrolledAt)}
                      {item.leftAt ? ` au ${formatIsoDate(item.leftAt)}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {item.isRepeater && <Badge tone="warning">Redoublant</Badge>}
                    <Badge tone="neutral">{ENROLLMENT_STATUS_LABEL[item.status] ?? item.status}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )
        )}
      </section>

      {/* Sortie / radiation */}
      <section className="space-y-3 border-t border-[var(--border)] pt-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Sortie / radiation</h3>
          {!exitOpen && (
            <button type="button" className={dangerLinkClass} onClick={() => setExitOpen(true)} disabled={writer.busy}>
              Enregistrer une sortie
            </button>
          )}
        </div>
        {exitOpen && (
          <form onSubmit={recordExit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Motif">
                <select
                  className={selectClass}
                  value={exitForm.reason}
                  onChange={(e) => setExitForm((f) => ({ ...f, reason: e.target.value as StudentExitReason }))}
                >
                  {Object.entries(STUDENT_EXIT_REASON_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Date de sortie">
                <input
                  className={inputClass}
                  type="date"
                  value={exitForm.exitDate}
                  onChange={(e) => setExitForm((f) => ({ ...f, exitDate: e.target.value }))}
                  required
                />
              </Field>
            </div>
            <Field label="Établissement d’accueil">
              <input
                className={inputClass}
                value={exitForm.destinationSchool}
                onChange={(e) => setExitForm((f) => ({ ...f, destinationSchool: e.target.value }))}
              />
            </Field>
            <Field label="Note">
              <input
                className={inputClass}
                value={exitForm.note}
                onChange={(e) => setExitForm((f) => ({ ...f, note: e.target.value }))}
              />
            </Field>
            <div className="flex items-center gap-2">
              <button className={buttonClass} disabled={writer.busy}>
                {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
                Confirmer la sortie
              </button>
              <button type="button" className={secondaryButtonClass} onClick={() => setExitOpen(false)} disabled={writer.busy}>
                Annuler
              </button>
            </div>
          </form>
        )}
      </section>

      <FormError message={writer.error} />

      {confirmWithdraw && current && (
        <ConfirmDialog
          title="Retirer de la classe ?"
          message={`${studentLabel} quitte ${current.classroom.name}. L’historique est conservé.`}
          confirmLabel="Retirer"
          busy={writer.busy}
          onConfirm={withdraw}
          onCancel={() => setConfirmWithdraw(false)}
        />
      )}
    </div>
  )
}
