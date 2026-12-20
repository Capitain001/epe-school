import { useState, type FormEvent } from 'react'
import { Badge, toast, buttonClass, ConfirmDialog, dangerLinkClass, Drawer, Field, FormError, Icon, inputClass, secondaryButtonClass, selectClass, Spinner } from '@epe/ui'
import type { createApi } from '../../lib/api'
import { asIsoDate } from '../../lib/academicCalendar'
import { describeClassroomChoice, formatStudentName, SEX_LABEL, STUDENT_STATUS_LABEL, type StudentStatus } from '../../lib/studentsView'
import { STUDENT_EXIT_REASON_LABEL, type StudentExitReason } from '../../lib/peopleLot2'
import { expectData, useActionRunner, type DataOf } from '../../lib/useApiData'
import { DocumentAttachmentsPanel } from '../documents/DocumentAttachmentsPanel'
import { StudentGuardiansSection } from './StudentGuardiansSection'
import { PhotoField } from './PhotoField'
import { uploadStudentPhoto } from '../../lib/avatars'

type Api = ReturnType<typeof createApi>
export type StudentDto = DataOf<Api['getStudentsAction']>[number]
export type ClassroomChoice = { id: string; name: string; enrolled: number; maxStudents: number | null }

const emptyForm = { lastName: '', firstName: '', sex: '', dateOfBirth: '', birthPlace: '', status: 'ACTIVE' as StudentStatus, classroomId: '' }

/** Fiche élève : identité, classe de l'année, suppression. Sans `student` : admission d'un nouvel élève. */
export function StudentDrawer({
  api,
  student,
  classrooms,
  hasYear,
  onClose,
  onChanged,
}: {
  api: Api
  student: StudentDto | null
  classrooms: ClassroomChoice[]
  hasYear: boolean
  onClose: () => void
  onChanged: () => void
}) {
  const writer = useActionRunner()
  const current = student?.enrollments[0] ?? null
  const [form, setForm] = useState(() =>
    student
      ? {
          lastName: student.lastName,
          firstName: student.firstName,
          sex: student.sex ?? '',
          dateOfBirth: student.dateOfBirth ? asIsoDate(student.dateOfBirth) : '',
          birthPlace: student.birthPlace ?? '',
          status: student.status as StudentStatus,
          classroomId: '',
        }
      : emptyForm,
  )
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null) // admission : envoyée une fois l'élève créé
  const [targetClass, setTargetClass] = useState(current?.classroom.id ?? '')
  const [confirm, setConfirm] = useState<'withdraw' | 'delete' | null>(null)
  const [view, setView] = useState<'details' | 'documents'>('details')
  const [exitOpen, setExitOpen] = useState(false)
  const [exitForm, setExitForm] = useState({
    reason: 'TRANSFER' as StudentExitReason,
    exitDate: new Date().toISOString().slice(0, 10),
    destinationSchool: '',
    note: '',
  })

  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }))
  const identity = () => ({
    lastName: form.lastName,
    firstName: form.firstName,
    sex: (form.sex || null) as 'MALE' | 'FEMALE' | null,
    dateOfBirth: form.dateOfBirth || null,
    birthPlace: form.birthPlace.trim() || null,
  })

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(
      async () => {
        if (student) {
          expectData(await api.updateStudentAction({ studentId: student.id, data: { ...identity(), status: form.status } }))
        } else {
          const created = expectData(await api.createStudentAction(identity()))
          if (form.classroomId) expectData(await api.createEnrollmentAction({ studentId: created.id, classroomId: form.classroomId }))
          if (pendingPhoto) {
            // L'élève est admis quoi qu'il arrive : un échec de photo ne doit pas faire croire le contraire.
            await uploadStudentPhoto(created.id, pendingPhoto).catch(() => toast('Élève admis, mais la photo n’a pas pu être envoyée. Ajoutez-la depuis sa fiche.'))
          }
        }
      },
      student ? 'Dossier mis à jour' : 'Élève admis',
    )
    if (done) {
      onChanged()
      if (!student) onClose()
    }
  }

  async function assign() {
    if (!student || !targetClass) return
    const done = await writer.run(
      async () =>
        expectData(
          current
            ? await api.changeEnrollmentClassAction({ enrollmentId: current.id, data: { classroomId: targetClass } })
            : await api.createEnrollmentAction({ studentId: student.id, classroomId: targetClass }),
        ),
      current ? 'Classe modifiée' : 'Élève affecté à la classe',
    )
    if (done) onChanged()
  }

  async function withdraw() {
    if (!current) return
    const done = await writer.run(async () => expectData(await api.withdrawEnrollmentAction({ enrollmentId: current.id })), 'Retiré de la classe')
    setConfirm(null)
    if (done) {
      setTargetClass('')
      onChanged()
    }
  }

  async function recordExit(event: FormEvent) {
    event.preventDefault()
    if (!student) return
    const done = await writer.run(
      async () =>
        expectData(
          await api.createStudentExitAction({
            studentId: student.id,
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

  async function remove() {
    if (!student) return
    const done = await writer.run(async () => expectData(await api.removeStudentAction({ studentId: student.id })), 'Dossier supprimé')
    setConfirm(null)
    if (done) {
      onChanged()
      onClose()
    }
  }

  const classChoices = (
    <select className={selectClass} value={student ? targetClass : form.classroomId} onChange={(e) => (student ? setTargetClass(e.target.value) : set('classroomId')(e.target.value))}>
      <option value="">{student ? 'Choisir une classe' : 'Sans classe pour l’instant'}</option>
      {classrooms.map((c) => {
        const { label, full } = describeClassroomChoice(c)
        return (
          <option key={c.id} value={c.id} disabled={full && c.id !== current?.classroom.id}>
            {label}
          </option>
        )
      })}
    </select>
  )

  return (
    <Drawer
      title={student ? formatStudentName(student) : 'Nouvel élève'}
      subtitle={student ? <span className="flex items-center gap-2">{student.matricule}{student.status !== 'ACTIVE' && <Badge tone="warning">{STUDENT_STATUS_LABEL[student.status as StudentStatus]}</Badge>}</span> : 'Le matricule est attribué automatiquement.'}
      onClose={onClose}
    >
      {student && view === 'documents' ? (
        <div className="space-y-5">
          <div className="flex items-center justify-between  pb-3">
            <button
              type="button"
              onClick={() => setView('details')}
              className="inline-flex items-center gap-1.5 text-sm text-[var(--muted)] transition hover:text-[var(--foreground)]"
            >
              <Icon name="chevronLeft" size={16} />
              Retour à la fiche
            </button>
            <h3 className="text-sm font-semibold">Pièces jointes</h3>
          </div>
          <DocumentAttachmentsPanel
            api={api}
            resourceType="STUDENT"
            resourceId={student.id}
            types={['GENERAL', 'PROFILE', 'MEDICAL', 'DISCIPLINE']}
            title="Documents du dossier"
          />
        </div>
      ) : (
      <div className="space-y-8">
        <form onSubmit={submit} className="space-y-4">
          <PhotoField
            studentId={student?.id}
            name={`${form.firstName} ${form.lastName}`.trim() || 'Nouvel élève'}
            path={student?.avatarUrl}
            pending={pendingPhoto}
            onPick={setPendingPhoto}
            onChanged={onChanged}
          />
          <div className="grid grid-cols-2 gap-4">
            <Field label="Nom"><input className={inputClass} value={form.lastName} onChange={(e) => set('lastName')(e.target.value)} required autoFocus={!student} /></Field>
            <Field label="Prénoms"><input className={inputClass} value={form.firstName} onChange={(e) => set('firstName')(e.target.value)} required /></Field>
            <Field label="Sexe">
              <select className={selectClass} value={form.sex} onChange={(e) => set('sex')(e.target.value)}>
                <option value="">Non renseigné</option>
                {Object.entries(SEX_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
            <Field label="Date de naissance"><input className={inputClass} type="date" value={form.dateOfBirth} onChange={(e) => set('dateOfBirth')(e.target.value)} /></Field>
          </div>
          <Field label="Lieu de naissance"><input className={inputClass} value={form.birthPlace} maxLength={120} onChange={(e) => set('birthPlace')(e.target.value)} /></Field>
          {student && (
            <Field label="Statut">
              <select className={selectClass} value={form.status} onChange={(e) => set('status')(e.target.value)}>
                {Object.entries(STUDENT_STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
          )}
          {!student && hasYear && <Field label="Classe de l’année en cours">{classChoices}</Field>}
          <FormError message={confirm ? null : writer.error} />
          <button className={buttonClass} disabled={writer.busy}>
            {writer.busy ? <Spinner size={14} /> : <Icon name={student ? 'check' : 'plus'} />}
            {student ? 'Enregistrer' : 'Admettre l’élève'}
          </button>
        </form>

        {student && (
          <section className="space-y-3 border-t border-[var(--border)] pt-6">
            <h3 className="text-sm font-semibold">Classe de l’année</h3>
            {!hasYear ? (
              <p className="text-sm text-[var(--muted)]">Définissez d’abord l’année scolaire en cours.</p>
            ) : (
              <>
                <p className="text-sm">
                  {current ? <>Actuellement en <span className="font-medium">{current.classroom.name}</span>.</> : <span className="text-[var(--muted)]">Cet élève n’a pas de classe cette année.</span>}
                </p>
                <div className="flex items-center gap-2">
                  <div className="flex-1">{classChoices}</div>
                  <button className={secondaryButtonClass} onClick={assign} disabled={writer.busy || !targetClass || targetClass === current?.classroom.id}>
                    {current ? 'Changer' : 'Affecter'}
                  </button>
                </div>
                {current && (
                  <button className={dangerLinkClass} onClick={() => setConfirm('withdraw')} disabled={writer.busy}>
                    Retirer de la classe
                  </button>
                )}
              </>
            )}
          </section>
        )}

        {student && <StudentGuardiansSection api={api} studentId={student.id} />}

        {student && (
          <section className="border-t border-[var(--border)] pt-6">
            <button
              type="button"
              onClick={() => setView('documents')}
              className="flex w-full items-center justify-between rounded-xs border border-[var(--border)] px-3.5 py-3 text-left transition hover:bg-[var(--surface-hover)]"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-semibold">Pièces jointes</p>
                <p className="text-xs text-[var(--muted)]">Consulter</p>
              </div>
              <Icon name="chevronRight" className="text-[var(--muted)]" />
            </button>
          </section>
        )}

        {student && (
          <section className="space-y-3 border-t border-[var(--border)] pt-6">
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
        )}

        {student && (
          <section className="border-t border-[var(--border)] pt-6">
            <button className={dangerLinkClass} onClick={() => setConfirm('delete')} disabled={writer.busy}>
              Supprimer ce dossier
            </button>
          </section>
        )}
      </div>
      )}

      {confirm === 'withdraw' && student && (
        <ConfirmDialog title="Retirer de la classe ?" message={`${formatStudentName(student)} quitte ${current?.classroom.name}. L’historique est conservé.`} confirmLabel="Retirer" busy={writer.busy} onConfirm={withdraw} onCancel={() => setConfirm(null)} />
      )}
      {confirm === 'delete' && student && (
        <ConfirmDialog title="Supprimer ce dossier ?" message={`Le dossier de ${formatStudentName(student)} (${student.matricule}) disparaît des listes. Le matricule n’est jamais réattribué.`} confirmLabel="Supprimer" busy={writer.busy} onConfirm={remove} onCancel={() => setConfirm(null)} />
      )}
    </Drawer>
  )
}
