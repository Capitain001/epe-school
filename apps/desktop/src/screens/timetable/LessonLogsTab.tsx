import { useState, type FormEvent } from 'react'
import {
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
import { dataOf, expectData, useActionRunner, useApiData } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>

/** Cahier de textes (`LessonLog`) par créneau × date. */
export function LessonLogsTab({ api, classroomId }: { api: Api; classroomId: string }) {
  const logs = useApiData(() => api.getLessonLogsAction(classroomId || undefined), [api, classroomId])
  const slots = useApiData(() => (classroomId ? api.getTimetableSlotsAction(classroomId) : api.getTimetableSlotsAction()), [api, classroomId])
  const teachers = useApiData(() => api.getTeachersAction(), [api])
  const writer = useActionRunner()

  const today = new Date().toISOString().slice(0, 10)
  const [form, setForm] = useState({
    slotId: '',
    date: today,
    authorId: '',
    content: '',
    homework: '',
    dueDate: '',
  })

  const rows = dataOf(logs.result)
  const slotRows = dataOf(slots.result) ?? []
  const teacherRows = dataOf(teachers.result) ?? []

  if (logs.offline) return <OfflineNotice onRetry={logs.reload} />
  if (!rows) return <LoadingList rows={4} />

  function pickSlot(slotId: string) {
    const slot = slotRows.find((s) => s.id === slotId)
    setForm((f) => ({ ...f, slotId, authorId: slot?.teacherId ?? f.authorId }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const done = await writer.run(async () => {
      expectData(
        await api.createLessonLogAction({
          slotId: form.slotId,
          date: form.date,
          authorId: form.authorId,
          content: form.content,
          homework: form.homework.trim() || null,
          dueDate: form.dueDate || null,
        }),
      )
    }, 'Séance ajoutée au cahier de textes')
    if (done) {
      setForm((f) => ({ ...f, content: '', homework: '', dueDate: '' }))
      logs.reload()
    }
  }

  async function remove(lessonLogId: string) {
    const done = await writer.run(async () => {
      expectData(await api.deleteLessonLogAction({ lessonLogId }))
    }, 'Entrée supprimée')
    if (done) logs.reload()
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Créneau">
            <select className={selectClass} value={form.slotId} onChange={(e) => pickSlot(e.target.value)} required>
              <option value="">Choisir un créneau…</option>
              {slotRows.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.classroom.name} · {s.subject.name} ({s.period.label})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Date de la séance">
            <input
              className={inputClass}
              type="date"
              value={form.date}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              required
            />
          </Field>
          <Field label="Enseignant">
            <select
              className={selectClass}
              value={form.authorId}
              onChange={(e) => setForm((f) => ({ ...f, authorId: e.target.value }))}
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
        </div>

        <Field label="Contenu du cours">
          <textarea
            className="min-h-20 w-full rounded-xs border border-[var(--border)] bg-[var(--background)] p-3 text-sm outline-none focus-visible:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            value={form.content}
            onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
            required
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Field label="Travail à faire (optionnel)">
              <input
                className={inputClass}
                value={form.homework}
                onChange={(e) => setForm((f) => ({ ...f, homework: e.target.value }))}
              />
            </Field>
          </div>
          <Field label="Pour le">
            <input
              className={inputClass}
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
            />
          </Field>
        </div>

        <FormError message={writer.error} />

        <button className={buttonClass} disabled={writer.busy || !form.slotId || !form.authorId || !form.content.trim()}>
          {writer.busy ? <Spinner size={14} /> : <Icon name="plus" />}
          Enregistrer la séance
        </button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon="book"
          title="Cahier de textes vide"
          hint="Saisissez le contenu d’une séance et le travail à faire pour les retrouver ici."
        />
      ) : (
        <ul className="divide-y divide-[var(--border)] text-sm">
          {rows.map((log) => (
            <li key={log.id} className="space-y-1.5 py-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-medium">{log.slot.classroom.name} · {log.slot.subject.name}</span>
                  <span className="ml-2 text-xs text-[var(--muted)]">
                    {formatIsoDate(log.date)} · {log.slot.period.label} · {[log.author.user.lastName, log.author.user.firstName].filter(Boolean).join(' ')}
                  </span>
                </div>
                <button type="button" className={dangerLinkClass} disabled={writer.busy} onClick={() => remove(log.id)}>
                  Supprimer
                </button>
              </div>
              <p className="whitespace-pre-wrap">{log.content}</p>
              {log.homework && (
                <p className="text-xs text-[var(--muted)]">
                  Travail à faire{log.dueDate ? ` (pour le ${formatIsoDate(log.dueDate)})` : ''} : {log.homework}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
