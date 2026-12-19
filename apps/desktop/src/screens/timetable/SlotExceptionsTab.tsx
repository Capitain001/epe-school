import { useState, type FormEvent } from 'react'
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
  selectClass,
  Spinner,
} from '@epe/ui'
import type { createApi } from '../../lib/api'
import { formatIsoDate } from '../../lib/academicCalendar'
import {
  SLOT_EXCEPTION_KIND_LABEL,
  SLOT_EXCEPTION_KIND_TONE,
  type SlotExceptionKind,
} from '../../lib/timetableLot3'
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>

/** Annulations, remplacements et déplacements ponctuels sur un créneau × date. */
export function SlotExceptionsTab({ api, classroomId }: { api: Api; classroomId: string }) {
  const exceptions = useApiData(() => api.getSlotExceptionsAction(classroomId || undefined), [api, classroomId])
  const slots = useApiData(() => (classroomId ? api.getTimetableSlotsAction(classroomId) : api.getTimetableSlotsAction()), [api, classroomId])
  const teachers = useApiData(() => api.getTeachersAction(), [api])
  const rooms = useApiData(() => api.getRoomsAction(), [api])
  const periods = useApiData(() => api.getTimePeriodsAction(), [api])
  const writer = useActionRunner()

  const [form, setForm] = useState({
    slotId: '',
    date: new Date().toISOString().slice(0, 10),
    kind: 'CANCELED' as SlotExceptionKind,
    substituteTeacherId: '',
    roomId: '',
    periodId: '',
    reason: '',
  })

  const rows = dataOf(exceptions.result)
  const slotRows = dataOf(slots.result) ?? []
  const teacherRows = dataOf(teachers.result) ?? []
  const roomRows = dataOf(rooms.result) ?? []
  const coursePeriods = (dataOf(periods.result) ?? []).filter((p) => !p.isBreak)

  if (exceptions.offline) return <OfflineNotice onRetry={exceptions.reload} />
  if (!rows) return <LoadingList rows={4} />

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(async () => {
      expectData(
        await api.createSlotExceptionAction({
          slotId: form.slotId,
          date: form.date,
          kind: form.kind,
          substituteTeacherId: form.kind === 'SUBSTITUTED' ? form.substituteTeacherId || null : null,
          roomId: form.kind === 'MOVED' ? form.roomId || null : null,
          periodId: form.kind === 'MOVED' ? form.periodId || null : null,
          reason: form.reason.trim() || null,
        }),
      )
    }, 'Exception enregistrée')
    if (done) {
      setForm((f) => ({ ...f, slotId: '', substituteTeacherId: '', roomId: '', periodId: '', reason: '' }))
      exceptions.reload()
    }
  }

  async function remove(slotExceptionId: string) {
    const done = await writer.run(async () => {
      expectData(await api.deleteSlotExceptionAction({ slotExceptionId }))
    }, 'Exception retirée')
    if (done) exceptions.reload()
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Créneau concerné">
            <select
              className={selectClass}
              value={form.slotId}
              onChange={(e) => setForm((f) => ({ ...f, slotId: e.target.value }))}
              required
            >
              <option value="">Choisir un créneau…</option>
              {slotRows.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.classroom.name} · {s.subject.name} ({s.period.label} {s.period.startTime}–{s.period.endTime})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Date">
            <input
              className={inputClass}
              type="date"
              value={form.date}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              required
            />
          </Field>
          <Field label="Nature">
            <select
              className={selectClass}
              value={form.kind}
              onChange={(e) => setForm((f) => ({ ...f, kind: e.target.value as SlotExceptionKind }))}
            >
              {Object.entries(SLOT_EXCEPTION_KIND_LABEL).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {form.kind === 'SUBSTITUTED' && (
            <Field label="Enseignant remplaçant">
              <select
                className={selectClass}
                value={form.substituteTeacherId}
                onChange={(e) => setForm((f) => ({ ...f, substituteTeacherId: e.target.value }))}
                required
              >
                <option value="">Choisir…</option>
                {teacherRows.map((t) => (
                  <option key={t.id} value={t.id}>
                    {[t.user.lastName, t.user.firstName].filter(Boolean).join(' ')}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {form.kind === 'MOVED' && (
            <>
              <Field label="Nouvelle salle">
                <select
                  className={selectClass}
                  value={form.roomId}
                  onChange={(e) => setForm((f) => ({ ...f, roomId: e.target.value }))}
                >
                  <option value="">Inchangée</option>
                  {roomRows.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </Field>
              <Field label="Nouvelle période">
                <select
                  className={selectClass}
                  value={form.periodId}
                  onChange={(e) => setForm((f) => ({ ...f, periodId: e.target.value }))}
                >
                  <option value="">Inchangée</option>
                  {coursePeriods.map((p) => (
                    <option key={p.id} value={p.id}>{p.label} · {p.startTime}–{p.endTime}</option>
                  ))}
                </select>
              </Field>
            </>
          )}
          <Field label="Motif">
            <input
              className={inputClass}
              value={form.reason}
              onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            />
          </Field>
        </div>

        <FormError message={writer.error} />

        <button className={buttonClass} disabled={writer.busy || !form.slotId || !form.date}>
          {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
          Enregistrer l’exception
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon="clock"
          title="Aucune exception ponctuelle"
          hint="Les annulations, remplacements et changements de salle ponctuels s’affichent ici sans modifier l’emploi du temps récurrent."
        />
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[var(--muted)]">
              <th className="py-2 font-normal">Date</th>
              <th className="font-normal">Cours</th>
              <th className="font-normal">Type</th>
              <th className="font-normal">Détail</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((ex) => (
              <tr key={ex.id} className="border-t border-[var(--border)]">
                <td className="py-2 tabular-nums">{formatIsoDate(ex.date)}</td>
                <td>
                  <span className="font-medium">{ex.slot.classroom.name}</span> · {ex.slot.subject.name}{' '}
                  <span className="text-xs text-[var(--muted)]">({ex.slot.period.label})</span>
                </td>
                <td>
                  <Badge tone={SLOT_EXCEPTION_KIND_TONE[ex.kind as SlotExceptionKind]}>
                    {SLOT_EXCEPTION_KIND_LABEL[ex.kind as SlotExceptionKind]}
                  </Badge>
                </td>
                <td className="text-[var(--muted)]">
                  {[
                    ex.substituteTeacher
                      ? `Remplacé par ${[ex.substituteTeacher.user.lastName, ex.substituteTeacher.user.firstName].filter(Boolean).join(' ')}`
                      : null,
                    ex.room ? `Salle ${ex.room.name}` : null,
                    ex.period ? `${ex.period.label} (${ex.period.startTime}–${ex.period.endTime})` : null,
                    ex.reason,
                  ]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </td>
                <td className="text-right">
                  <button type="button" className={dangerLinkClass} disabled={writer.busy} onClick={() => remove(ex.id)}>
                    Retirer
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
