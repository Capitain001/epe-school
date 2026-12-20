import { useState, type FormEvent } from 'react'
import { buttonClass, Field, FormError, inputClass, selectClass } from '@epe/ui'
import type { createApi } from '../../lib/api'
import { describeCreateClassesLabel, groupLevelsByCycle, planClassCreation } from '../../lib/classroomsLayout'
import { expectData, useActionRunner, type DataOf } from '../../lib/useApiData'
import type { SeriesRow } from './SeriesPanel'

type Api = ReturnType<typeof createApi>
type GradeLevel = DataOf<Api['getGradeLevelsAction']>[number]
type Classroom = DataOf<Api['getClassroomsAction']>[number]
type NamingStyle = 'LETTERS' | 'NUMBERS'

const EMPTY_FORM = { gradeLevelId: '', seriesId: '', count: '1', style: 'LETTERS' as NamingStyle, maxStudents: '' }

type Props = {
  api: Api
  academicYearId: string
  levels: GradeLevel[]
  /** Séries de l'école : choix facultatif, jamais imposé. */
  series: SeriesRow[]
  classrooms: Classroom[]
  onChanged: () => void
  /** Appelé après une création réussie (l'écran peut alors replier le formulaire). */
  onCreated?: () => void
}

/** Création de classes en lot : un niveau, un nombre de divisions (6e A, 6e B…), effectif maximum commun. */
export function ClassroomForm({ api, academicYearId, levels, series, classrooms, onChanged, onCreated }: Props) {
  const writer = useActionRunner()
  const [form, setForm] = useState(EMPTY_FORM)
  const level = levels.find((l) => l.id === form.gradeLevelId)
  const plan = planClassCreation({
    levelName: level?.name ?? null,
    count: Number(form.count),
    style: form.style,
    existingNames: classrooms.map((c) => c.name),
  })
  const levelGroups = groupLevelsByCycle(levels)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!level) return
    const maxStudents = form.maxStudents ? Number(form.maxStudents) : null
    const ok = await writer.run(async () => {
      for (const name of plan.names) {
        expectData(await api.createClassroomAction({ academicYearId, gradeLevelId: level.id, seriesId: form.seriesId || null, name, maxStudents }))
      }
    }, plan.names.length > 1 ? `${plan.names.length} classes créées` : 'Classe créée')
    onChanged()
    if (ok) {
      setForm({ ...form, count: '1' })
      onCreated?.()
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex flex-wrap items-end gap-4">
        <div className="w-56">
          <Field label="Niveau">
            <select className={selectClass} value={form.gradeLevelId} onChange={(e) => setForm({ ...form, gradeLevelId: e.target.value })} required>
              <option value="">Choisir…</option>
              {levelGroups.map((group) => (
                <optgroup key={group.cycleName} label={group.cycleName}>
                  {group.levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </optgroup>
              ))}
            </select>
          </Field>
        </div>
        {series.length > 0 && (
          <div className="w-36">
            <Field label="Série">
              <select className={selectClass} value={form.seriesId} onChange={(e) => setForm({ ...form, seriesId: e.target.value })}>
                <option value="">Aucune</option>
                {series.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </Field>
          </div>
        )}
        <div className="w-28">
          <Field label="Nombre">
            <input className={inputClass} type="number" min={1} max={26} value={form.count} onChange={(e) => setForm({ ...form, count: e.target.value })} required />
          </Field>
        </div>
        <div className="w-36">
          <Field label="Noms">
            <select
              className={`${selectClass} disabled:opacity-50`}
              value={form.style}
              disabled={!plan.usesNamingStyle}
              onChange={(e) => setForm({ ...form, style: e.target.value as NamingStyle })}
            >
              <option value="LETTERS">A, B, C…</option>
              <option value="NUMBERS">1, 2, 3…</option>
            </select>
          </Field>
        </div>
        <div className="w-40">
          <Field label="Effectif max">
            <input className={inputClass} type="number" min={1} placeholder="Facultatif" value={form.maxStudents} onChange={(e) => setForm({ ...form, maxStudents: e.target.value })} />
          </Field>
        </div>
        <button className={buttonClass} disabled={writer.busy || plan.names.length === 0}>{describeCreateClassesLabel(plan.names.length)}</button>
      </div>

      {plan.names.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[var(--muted)]">À créer :</span>
          {plan.names.map((name) => <span key={name} className="inline-flex h-6 items-center rounded-xs bg-[var(--surface-hover)] px-2">{name}</span>)}
        </div>
      )}
      {plan.alreadyExist && <p className="text-xs text-[var(--muted)]">Ces classes existent déjà.</p>}
      <FormError message={writer.error} />
    </form>
  )
}
