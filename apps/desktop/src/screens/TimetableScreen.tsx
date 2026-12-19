import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { hasData } from '@epe/types'
import {
  buttonClass,
  ConfirmDialog,
  dangerLinkClass,
  EmptyState,
  Field,
  FormError,
  Icon,
  selectClass,
  Spinner,
  toast,
  LoadingList,
  OfflineNotice,
} from '@epe/ui'
import { Link } from '@tanstack/react-router'
import { PATHS } from '../lib/views'
import { WeekGrid, type WeekSlot } from './timetable/WeekGrid'
import { TimePeriodsTab } from './timetable/TimePeriodsTab'
import { SlotExceptionsTab } from './timetable/SlotExceptionsTab'
import { JustificationsTab } from './timetable/JustificationsTab'
import { LessonLogsTab } from './timetable/LessonLogsTab'
import type { createApi } from '../lib/api'
import { failureMessage, useApiData } from '../lib/useApiData'

type Api = ReturnType<typeof createApi>
type TimetableTab = 'slots' | 'periods' | 'exceptions' | 'justifications' | 'lessons'

const TABS: { id: TimetableTab; label: string }[] = [
  { id: 'slots', label: 'Emploi du temps' },
  { id: 'periods', label: 'Grille horaire' },
  { id: 'exceptions', label: 'Remplacements' },
  { id: 'justifications', label: 'Justifications' },
  { id: 'lessons', label: 'Cahier de textes' },
]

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
  const periods = useApiData(() => api.getTimePeriodsAction(), [api])

  const [tab, setTab] = useState<TimetableTab>('slots')
  const [classroomId, setClassroomId] = useState('')
  const slots = useApiData(
    () => (classroomId ? api.getTimetableSlotsAction(classroomId) : Promise.resolve(null)),
    [api, classroomId],
  )
  const classSubjects = useApiData(
    () => (classroomId ? api.getClassSubjectsAction(classroomId) : Promise.resolve(null)),
    [api, classroomId],
  )

  const [form, setForm] = useState({ dayOfWeek: 1, periodId: '', subjectId: '', teacherId: '', roomId: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [layout, setLayout] = useState<'grid' | 'list'>('grid')
  const [toRemove, setToRemove] = useState<{ id: string; label: string } | null>(null)
  const [removing, setRemoving] = useState(false)

  const classroomRows = classrooms.result && hasData(classrooms.result) ? classrooms.result.data : null
  const subjectRows = subjects.result && hasData(subjects.result) ? subjects.result.data : null
  const roomRows = rooms.result && hasData(rooms.result) ? rooms.result.data : null
  const teacherRows = teachers.result && hasData(teachers.result) ? teachers.result.data : null
  const periodRows = periods.result && hasData(periods.result) ? periods.result.data : null
  const coursePeriods = useMemo(() => (periodRows ?? []).filter((p) => !p.isBreak), [periodRows])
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
        periodId: form.periodId,
      })
      if (hasData(res)) {
        const currentIdx = coursePeriods.findIndex((p) => p.id === form.periodId)
        const nextPeriodId = currentIdx >= 0 && currentIdx + 1 < coursePeriods.length ? coursePeriods[currentIdx + 1].id : ''
        setForm((current) => ({ ...current, periodId: nextPeriodId, subjectId: '' }))
        toast('Créneau ajouté')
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
    setRemoving(true)
    try {
      const res = await api.removeTimetableSlotAction({ slotId })
      if (hasData(res)) {
        toast('Créneau retiré')
        slots.reload()
      } else setError(res.error)
    } catch (e) {
      setError(failureMessage(e))
    } finally {
      setRemoving(false)
      setToRemove(null)
    }
  }

  if (classrooms.offline) return <OfflineNotice onRetry={classrooms.reload} />
  if (classroomRows && classroomRows.length === 0) {
    return (
      <EmptyState
        icon="clock"
        title="Aucune classe"
        hint="L’emploi du temps se construit classe par classe : créez d’abord les classes."
        action={<Link to={PATHS.classrooms} className={buttonClass}>Aller aux classes</Link>}
      />
    )
  }
  if (!classroomRows) return <LoadingList rows={4} />

  const missing =
    periodRows?.length === 0 ? 'Aucune période horaire : configurez la grille horaire de l’école.' :
    teacherRows?.length === 0 ? 'Aucun enseignant : ajoutez-en dans l’écran Enseignants.' :
    subjectOptions.length === 0 ? 'Aucune matière : ajoutez-les dans l’écran Matières et salles.' : null
  const canSubmit = !!classroomId && !!form.subjectId && !!form.teacherId && !!form.periodId

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-1 border-b border-[var(--border)]" role="tablist" aria-label="Sections emploi du temps">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className="-mb-px border-b-2 px-3 py-2 text-sm transition aria-selected:border-[var(--accent)] aria-selected:font-medium aria-selected:text-[var(--foreground)] border-transparent text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'periods' && <TimePeriodsTab api={api} onChanged={periods.reload} />}
      {tab === 'exceptions' && <SlotExceptionsTab api={api} classroomId={classroomId} />}
      {tab === 'justifications' && <JustificationsTab api={api} />}
      {tab === 'lessons' && <LessonLogsTab api={api} classroomId={classroomId} />}

      {tab === 'slots' && (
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
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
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
          <Field label="Période">
            <select className={selectClass} value={form.periodId} onChange={(e) => setForm({ ...form, periodId: e.target.value })} required>
              <option value="" />
              {coursePeriods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} · {p.startTime}–{p.endTime}
                </option>
              ))}
            </select>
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
          {busy ? <Spinner size={14} /> : <Icon name="plus" />}
          Ajouter le créneau
        </button>
      </form>

      {slots.offline && <OfflineNotice onRetry={slots.reload} />}
      {!slotRows && slots.loading && <LoadingList rows={3} />}
      {slotRows && slotRows.length === 0 && (
        <EmptyState icon="clock" title="Aucun créneau pour cette classe" hint="Renseignez jour, horaires, matière et enseignant ci-dessus : la semaine se dessine ici." />
      )}
      {slotRows && slotRows.length > 0 && (
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Semaine type</h2>
          <div className="flex rounded-xs border border-[var(--border)] p-0.5 text-xs" role="group" aria-label="Affichage">
            {(['grid', 'list'] as const).map((mode) => (
              <button
                key={mode}
                aria-pressed={layout === mode}
                onClick={() => setLayout(mode)}
                className="h-6 rounded-xs px-2.5 text-[var(--muted)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:font-medium aria-pressed:text-[var(--accent)]"
              >
                {mode === 'grid' ? 'Grille' : 'Liste'}
              </button>
            ))}
          </div>
        </div>
      )}
      {slotRows && slotRows.length > 0 && layout === 'grid' && (
        <WeekGrid
          days={DAYS}
          slots={slotRows.map<WeekSlot>((slot) => ({
            id: slot.id,
            dayOfWeek: slot.dayOfWeek,
            startTime: slot.period.startTime,
            endTime: slot.period.endTime,
            subject: { id: slot.subjectId, name: slot.subject.name },
            teacherName: person(slot.teacher.user),
            roomName: slot.room?.name ?? null,
          }))}
          onRemove={(slot) => setToRemove({ id: slot.id, label: `${slot.subject.name}, ${DAYS.find((d) => d.value === slot.dayOfWeek)?.label.toLowerCase()} ${slot.startTime}–${slot.endTime}` })}
        />
      )}
      {slotRows && slotRows.length > 0 && layout === 'list' && (
        <div className="space-y-6">
          {DAYS.map((day) => {
            const daySlots = slotRows.filter((s) => s.dayOfWeek === day.value)
            if (daySlots.length === 0) return null
            return (
              <section key={day.value}>
                <h3 className="mb-1 text-sm font-semibold">{day.label}</h3>
                <table className="w-full text-sm">
                  <tbody>
                    {daySlots.map((slot) => (
                      <tr key={slot.id} className="border-t border-[var(--border)]">
                        <td className="w-40 py-2 tabular-nums">
                          {slot.period.label} · {slot.period.startTime} – {slot.period.endTime}
                        </td>
                        <td>{slot.subject.name}</td>
                        <td>{person(slot.teacher.user)}</td>
                        <td className="text-[var(--muted)]">{slot.room?.name ?? ''}</td>
                        <td className="text-right">
                          <button className={dangerLinkClass} onClick={() => setToRemove({ id: slot.id, label: `${slot.subject.name}, ${day.label.toLowerCase()} ${slot.period.startTime}–${slot.period.endTime}` })}>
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

      {toRemove && (
        <ConfirmDialog
          title="Retirer ce créneau ?"
          message={toRemove.label}
          confirmLabel="Retirer"
          busy={removing}
          onConfirm={() => remove(toRemove.id)}
          onCancel={() => setToRemove(null)}
        />
      )}
        </div>
      )}
    </div>
  )
}
