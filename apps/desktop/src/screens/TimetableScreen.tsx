import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { hasData } from '@epe/types'
import { buttonClass, dangerLinkClass, Field, FormError, inputClass, selectClass } from '@epe/client/ui'
import type { createApi } from '../lib/api'
import { failureMessage, useApiData } from '../lib/useApiData'

type Api = ReturnType<typeof createApi>

const DAYS = [
  { value: 1, label: 'Lundi' },
  { value: 2, label: 'Mardi' },
  { value: 3, label: 'Mercredi' },
  { value: 4, label: 'Jeudi' },
  { value: 5, label: 'Vendredi' },
  { value: 6, label: 'Samedi' },
] as const

const person = (user: { firstName: string | null; lastName: string | null }) =>
  [user.lastName, user.firstName].filter(Boolean).join(' ')

export function TimetableScreen({ api }: { api: Api }) {
  const classrooms = useApiData(() => api.getClassroomsAction(), [api])
  const subjects = useApiData(() => api.getSubjectsAction(), [api])
  const rooms = useApiData(() => api.getRoomsAction(), [api])
  const teachers = useApiData(() => api.getTeachersAction(), [api])

  const [classroomId, setClassroomId] = useState('')
  const slots = useApiData(
    () => (classroomId ? api.getTimetableSlotsAction(classroomId) : Promise.resolve(null)),
    [api, classroomId],
  )
  const classSubjects = useApiData(
    () => (classroomId ? api.getClassSubjectsAction(classroomId) : Promise.resolve(null)),
    [api, classroomId],
  )

  const [form, setForm] = useState({ dayOfWeek: 1, startTime: '', endTime: '', subjectId: '', teacherId: '', roomId: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const classroomRows = classrooms.result && hasData(classrooms.result) ? classrooms.result.data : null
  const subjectRows = subjects.result && hasData(subjects.result) ? subjects.result.data : null
  const roomRows = rooms.result && hasData(rooms.result) ? rooms.result.data : null
  const teacherRows = teachers.result && hasData(teachers.result) ? teachers.result.data : null
  const slotRows = slots.result && hasData(slots.result) ? slots.result.data : null
  const classSubjectRows = classSubjects.result && hasData(classSubjects.result) ? classSubjects.result.data : null

  useEffect(() => {
    if (!classroomId && classroomRows?.length) setClassroomId(classroomRows[0].id)
  }, [classroomId, classroomRows])

  // Matières de la classe si elles sont définies, sinon toutes les matières de l'école.
  const subjectOptions = useMemo(() => {
    if (classSubjectRows?.length) return classSubjectRows.map((cs) => cs.subject)
    return subjectRows ?? []
  }, [classSubjectRows, subjectRows])

  function pickSubject(subjectId: string) {
    const assigned = classSubjectRows?.find((cs) => cs.subjectId === subjectId)?.teacherId
    setForm((current) => ({ ...current, subjectId, teacherId: assigned ?? current.teacherId }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await api.createTimetableSlotAction({
        classroomId,
        subjectId: form.subjectId,
        teacherId: form.teacherId,
        roomId: form.roomId || null,
        dayOfWeek: form.dayOfWeek,
        startTime: form.startTime,
        endTime: form.endTime,
      })
      if (hasData(res)) {
        // Le créneau suivant commence en général où celui-ci se termine.
        setForm((current) => ({ ...current, startTime: current.endTime, endTime: '', subjectId: '' }))
        slots.reload()
      } else setError(res.error)
    } catch (e) {
      setError(failureMessage(e))
    } finally {
      setBusy(false)
    }
  }

  async function remove(slotId: string) {
    setError(null)
    try {
      const res = await api.removeTimetableSlotAction({ slotId })
      if (hasData(res)) slots.reload()
      else setError(res.error)
    } catch (e) {
      setError(failureMessage(e))
    }
  }

  if (classrooms.offline) return <p className="text-sm text-[var(--muted)]">Serveur injoignable.</p>
  if (classroomRows && classroomRows.length === 0) {
    return <p className="text-sm text-[var(--muted)]">Aucune classe : créez-les d’abord dans Structure (interface web du serveur).</p>
  }
  if (!classroomRows) return null

  const missing =
    teacherRows?.length === 0 ? 'Aucun enseignant : ajoutez-en dans l’écran Enseignants.' :
    subjectOptions.length === 0 ? 'Aucune matière : créez-les dans Structure (interface web du serveur).' : null
  const canSubmit = !!classroomId && !!form.subjectId && !!form.teacherId && !!form.startTime && !!form.endTime

  return (
    <div className="space-y-8">
      <div className="max-w-xs">
        <Field label="Classe">
          <select className={selectClass} value={classroomId} onChange={(e) => setClassroomId(e.target.value)}>
            {classroomRows.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <Field label="Jour">
            <select
              className={selectClass}
              value={form.dayOfWeek}
              onChange={(e) => setForm({ ...form, dayOfWeek: Number(e.target.value) })}
            >
              {DAYS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Début">
            <input className={inputClass} type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} required />
          </Field>
          <Field label="Fin">
            <input className={inputClass} type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} required />
          </Field>
          <Field label="Matière">
            <select className={selectClass} value={form.subjectId} onChange={(e) => pickSubject(e.target.value)} required>
              <option value="" />
              {subjectOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Enseignant">
            <select className={selectClass} value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })} required>
              <option value="" />
              {teacherRows?.map((t) => (
                <option key={t.id} value={t.id}>
                  {person(t.user)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Salle">
            <select className={selectClass} value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })}>
              <option value="" />
              {roomRows?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {missing && <p className="text-sm text-[var(--muted)]">{missing}</p>}
        <FormError message={error} />
        <button className={buttonClass} disabled={busy || !canSubmit}>
          Ajouter le créneau
        </button>
      </form>

      {slots.offline && <p className="text-sm text-[var(--muted)]">Serveur injoignable.</p>}
      {slotRows && slotRows.length === 0 && <p className="text-sm text-[var(--muted)]">Aucun créneau pour cette classe.</p>}
      {slotRows && slotRows.length > 0 && (
        <div className="space-y-6">
          {DAYS.map((day) => {
            const daySlots = slotRows.filter((s) => s.dayOfWeek === day.value)
            if (daySlots.length === 0) return null
            return (
              <section key={day.value}>
                <h2 className="mb-1 text-sm font-medium">{day.label}</h2>
                <table className="w-full text-sm">
                  <tbody>
                    {daySlots.map((slot) => (
                      <tr key={slot.id} className="border-t border-[var(--border)]">
                        <td className="w-32 py-2 tabular-nums">
                          {slot.startTime} – {slot.endTime}
                        </td>
                        <td>{slot.subject.name}</td>
                        <td>{person(slot.teacher.user)}</td>
                        <td className="text-[var(--muted)]">{slot.room?.name ?? ''}</td>
                        <td className="text-right">
                          <button className={dangerLinkClass} onClick={() => remove(slot.id)}>
                            Retirer
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
