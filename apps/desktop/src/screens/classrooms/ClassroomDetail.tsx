import { useState, type FormEvent } from 'react'
import { Badge, buttonClass, dangerLinkClass, EmptyState, Field, FormError, Icon, inputClass, linkButtonClass, secondaryButtonClass, selectClass } from '@epe/client/ui'
import { LoadingList } from '../../components/states'
import type { createApi } from '../../lib/api'
import { describeTeacher } from '../../lib/schoolStructure'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type Classroom = DataOf<Api['getClassroomsAction']>[number]
type Teacher = DataOf<Api['getTeachersAction']>[number]
type Subject = DataOf<Api['getSubjectsAction']>[number]

type Props = { api: Api; classroom: Classroom; classrooms: Classroom[]; teachers: Teacher[]; subjects: Subject[]; onBack: () => void; onChanged: () => void }

/** Une classe : professeur principal, matières enseignées, enseignant, coefficient et volume horaire. */
export function ClassroomDetail({ api, classroom, classrooms, teachers, subjects, onBack, onChanged }: Props) {
  const classSubjects = useApiData(() => api.getClassSubjectsAction(classroom.id), [api, classroom.id])
  const rows = dataOf(classSubjects.result) ?? []
  const writer = useActionRunner()
  const [form, setForm] = useState({ subjectId: '', teacherId: '', coefficient: '1', hoursPerWeek: '' })
  const [copyFromId, setCopyFromId] = useState('')

  const assigned = new Set(rows.map((row) => row.subjectId))
  const available = subjects.filter((subject) => !assigned.has(subject.id))
  const teacherName = (id: string | null) => {
    const teacher = teachers.find((t) => t.id === id)
    return teacher ? describeTeacher(teacher) : null
  }

  const refresh = () => {
    classSubjects.reload()
    onChanged()
  }

  async function setMainTeacher(mainTeacherId: string) {
    if (await writer.run(async () => expectData(await api.updateClassroomAction({ classroomId: classroom.id, data: { mainTeacherId: mainTeacherId || null } })), 'Professeur principal mis à jour')) onChanged()
  }

  async function add(event: FormEvent) {
    event.preventDefault()
    const ok = await writer.run(async () =>
      expectData(await api.createClassSubjectAction({
        classroomId: classroom.id,
        subjectId: form.subjectId,
        teacherId: form.teacherId || null,
        coefficient: Number(form.coefficient) || 1,
        hoursPerWeek: form.hoursPerWeek ? Number(form.hoursPerWeek) : null,
      })),
      'Matière ajoutée à la classe',
    )
    if (ok) setForm({ ...form, subjectId: '', hoursPerWeek: '' })
    refresh()
  }

  async function setTeacher(classSubjectId: string, teacherId: string) {
    if (await writer.run(async () => expectData(await api.updateClassSubjectAction({ classSubjectId, data: { teacherId: teacherId || null } })), 'Enseignant affecté')) refresh()
  }

  async function remove(classSubjectId: string) {
    if (await writer.run(async () => expectData(await api.deleteClassSubjectAction({ classSubjectId })), 'Matière retirée de la classe')) refresh()
  }

  async function copyFrom() {
    await writer.run(async () => {
      const source = expectData(await api.getClassSubjectsAction(copyFromId))
      for (const row of source.filter((r) => !assigned.has(r.subjectId))) {
        expectData(await api.createClassSubjectAction({
          classroomId: classroom.id, subjectId: row.subjectId, teacherId: row.teacherId,
          coefficient: Number(row.coefficient), hoursPerWeek: row.hoursPerWeek === null ? null : Number(row.hoursPerWeek),
        }))
      }
    }, 'Matières copiées')
    setCopyFromId('')
    refresh()
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] pb-3">
        <button className={`${linkButtonClass} inline-flex items-center gap-1`} onClick={onBack}>
          <Icon name="chevronLeft" size={14} />
          Classes
        </button>
        <h2 className="flex items-center gap-2 text-base font-semibold">
          {classroom.name}
          <Badge tone="accent">{classroom._count.enrollments} élève{classroom._count.enrollments > 1 ? 's' : ''}</Badge>
        </h2>
      </div>
      <FormError message={writer.error} />

      <section className="space-y-2">
        <Field label="Professeur principal">
          <select className={selectClass} value={classroom.mainTeacherId ?? ''} onChange={(e) => setMainTeacher(e.target.value)} disabled={writer.busy}>
            <option value="">Non défini</option>
            {teachers.map((t) => <option key={t.id} value={t.id}>{describeTeacher(t)}</option>)}
          </select>
        </Field>
        {teachers.length === 0 && <p className="text-xs text-[var(--muted)]">Aucun enseignant : créez-les dans l’écran Enseignants.</p>}
      </section>

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          Matières de la classe {rows.length > 0 && <Badge>{rows.length}</Badge>}
        </h3>
        {rows.length === 0 && classSubjects.loading && <LoadingList rows={3} />}
        {rows.length === 0 && !classSubjects.loading && (
          <EmptyState icon="book" title="Aucune matière pour cette classe" hint="Ajoutez-les une à une ci-dessous, ou copiez celles d’une autre classe." />
        )}
        {rows.length > 0 && (
          <table className="w-full text-sm">
            <thead className="text-left text-[var(--muted)]">
              <tr><th className="py-2 font-normal">Matière</th><th className="font-normal">Enseignant</th><th className="font-normal">Coef.</th><th className="font-normal">H/sem.</th><th /></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-[var(--border)]">
                  <td className="py-2">{row.subject.name}</td>
                  <td>
                    <select className={selectClass} value={row.teacherId ?? ''} onChange={(e) => setTeacher(row.id, e.target.value)} disabled={writer.busy} aria-label={`Enseignant de ${row.subject.name}`}>
                      <option value="">{row.teacherId && !teacherName(row.teacherId) ? 'Enseignant retiré' : 'Non affecté'}</option>
                      {teachers.map((t) => <option key={t.id} value={t.id}>{describeTeacher(t)}</option>)}
                    </select>
                  </td>
                  <td>{String(row.coefficient)}</td>
                  <td>{row.hoursPerWeek === null ? '' : String(row.hoursPerWeek)}</td>
                  <td className="text-right"><button className={dangerLinkClass} disabled={writer.busy} onClick={() => remove(row.id)}>Retirer</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {subjects.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Aucune matière dans l’école : ajoutez-les dans l’écran Matières et salles.</p>
        ) : available.length > 0 && (
          <form onSubmit={add} className="flex flex-wrap items-end gap-4 pt-2">
            <Field label="Matière">
              <select className={selectClass} value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })} required>
                <option value="">Choisir…</option>
                {available.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Enseignant">
              <select className={selectClass} value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
                <option value="">Non affecté</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{describeTeacher(t)}</option>)}
              </select>
            </Field>
            <Field label="Coefficient">
              <input className={inputClass} type="number" step="0.5" min="0.5" value={form.coefficient} onChange={(e) => setForm({ ...form, coefficient: e.target.value })} />
            </Field>
            <Field label="Heures / semaine">
              <input className={inputClass} type="number" step="0.5" min="0.5" value={form.hoursPerWeek} onChange={(e) => setForm({ ...form, hoursPerWeek: e.target.value })} />
            </Field>
            <button className={buttonClass} disabled={writer.busy}>
              <Icon name="plus" />
              Ajouter
            </button>
          </form>
        )}

        {classrooms.length > 1 && available.length > 0 && (
          <div className="flex items-end gap-3 pt-2">
            <Field label="Copier les matières d’une autre classe">
              <select className={selectClass} value={copyFromId} onChange={(e) => setCopyFromId(e.target.value)}>
                <option value="">Choisir une classe…</option>
                {classrooms.filter((c) => c.id !== classroom.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <button className={secondaryButtonClass} disabled={writer.busy || !copyFromId} onClick={copyFrom}>
              <Icon name="copy" />
              Copier
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
