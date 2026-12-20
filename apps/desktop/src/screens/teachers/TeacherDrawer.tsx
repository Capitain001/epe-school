import { useId, useState, type FormEvent } from 'react'
import {
  Badge,
  buttonClass,
  dangerLinkClass,
  Drawer,
  Field,
  FormError,
  Icon,
  inputClass,
  secondaryButtonClass,
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { asIsoDate } from '../../lib/academicCalendar'
import { EMPLOYMENT_TYPE_LABEL, type EmploymentType } from '../../lib/peopleLot2'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
export type TeacherDto = DataOf<Api['getTeachersAction']>[number]

/** Fiche enseignant : contrat, date d'embauche et habilitations matières (`TeacherSubject`). */
export function TeacherDrawer({
  api,
  teacher,
  onClose,
  onChanged,
}: {
  api: Api
  teacher: TeacherDto
  onClose: () => void
  onChanged: () => void
}) {
  const subjects = useApiData(() => api.getSubjectsAction(), [api])
  const qualifications = useApiData(() => api.getTeacherSubjectsAction(teacher.id), [api, teacher.id])
  const writer = useActionRunner()

  const formId = useId()
  const initialHireDate = teacher.hireDate ? asIsoDate(teacher.hireDate) : ''
  const initialEmploymentType = teacher.employmentType ?? ''

  const [hireDate, setHireDate] = useState(initialHireDate)
  const [employmentType, setEmploymentType] = useState<string>(initialEmploymentType)
  const [subjectId, setSubjectId] = useState('')

  const hasDetailsChanges = hireDate !== initialHireDate || employmentType !== initialEmploymentType

  const allSubjects = dataOf(subjects.result) ?? []
  const qualRows = dataOf(qualifications.result) ?? []
  const assignedIds = new Set(qualRows.map((q) => q.subjectId))
  const availableSubjects = allSubjects.filter((s) => !assignedIds.has(s.id))

  const fullName = [teacher.user.lastName, teacher.user.firstName].filter(Boolean).join(' ')

  async function saveDetails(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(async () => {
      expectData(
        await api.updateTeacherAction({
          teacherId: teacher.id,
          data: {
            hireDate: hireDate || null,
            employmentType: (employmentType || null) as EmploymentType | null,
          },
        }),
      )
    }, 'Fiche enseignant mise à jour')
    if (done) onChanged()
  }

  async function addQualification() {
    if (!subjectId) return
    const done = await writer.run(async () => {
      expectData(await api.createTeacherSubjectAction({ teacherId: teacher.id, subjectId }))
    }, 'Habilitation ajoutée')
    if (done) {
      setSubjectId('')
      qualifications.reload()
    }
  }

  async function removeQualification(teacherSubjectId: string) {
    const done = await writer.run(async () => {
      expectData(await api.deleteTeacherSubjectAction({ teacherSubjectId }))
    }, 'Habilitation retirée')
    if (done) qualifications.reload()
  }

  return (
    <Drawer
      title={fullName}
      subtitle={teacher.user.email ?? 'Sans compte de connexion'}
      onClose={onClose}
    >
      <div className="space-y-8">
        <form id={formId} onSubmit={saveDetails} className="space-y-4">
          <h3 className="text-sm font-semibold">Contrat</h3>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Type de contrat">
              <select className={selectClass} value={employmentType} onChange={(e) => setEmploymentType(e.target.value)}>
                <option value="">Non renseigné</option>
                {Object.entries(EMPLOYMENT_TYPE_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </Field>
            <Field label="Date d’embauche">
              <input className={inputClass} type="date" value={hireDate} onChange={(e) => setHireDate(e.target.value)} />
            </Field>
          </div>
        </form>

        <section className="space-y-3 border-t border-[var(--border)] pt-6">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            Habilitations matières {qualifications.result && <Badge>{qualRows.length}</Badge>}
          </h3>

          {qualRows.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">Aucune matière habilitée pour cet enseignant.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)] text-sm">
              {qualRows.map((q) => (
                <li key={q.id} className="flex items-center justify-between py-2">
                  <span>
                    <span className="font-medium">{q.subject.name}</span>
                    {q.subject.code && <span className="ml-2 text-xs text-[var(--muted)]">{q.subject.code}</span>}
                  </span>
                  <button
                    type="button"
                    className={dangerLinkClass}
                    disabled={writer.busy}
                    onClick={() => removeQualification(q.id)}
                  >
                    Retirer
                  </button>
                </li>
              ))}
            </ul>
          )}

          {availableSubjects.length > 0 && (
            <div className="flex items-center gap-2 pt-2">
              <select
                className={`${selectClass} flex-1`}
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                aria-label="Matière à habiliter"
              >
                <option value="">Ajouter une matière…</option>
                {availableSubjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <button
                type="button"
                className={secondaryButtonClass}
                disabled={writer.busy || !subjectId}
                onClick={addQualification}
              >
                Ajouter
              </button>
            </div>
          )}
        </section>

        <FormError message={writer.error} />

        {hasDetailsChanges && (
          <div className="flex justify-end pt-4">
            <button type="submit" form={formId} className={buttonClass} disabled={writer.busy}>
              {writer.busy ? <Spinner size={14} /> : <Icon name="check" />}
              Enregistrer
            </button>
          </div>
        )}
      </div>
    </Drawer>
  )
}
