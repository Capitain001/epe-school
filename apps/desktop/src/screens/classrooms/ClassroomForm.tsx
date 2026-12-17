import { useState, type FormEvent } from 'react'
import { buttonClass, Field, FormError, inputClass, selectClass } from '@epe/client/ui'
import type { createApi } from '../../lib/api'
import { buildClassNames, excludeExistingNames } from '../../lib/schoolStructure'
import { expectData, useActionRunner, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type GradeLevel = DataOf<Api['getGradeLevelsAction']>[number]
type Classroom = DataOf<Api['getClassroomsAction']>[number]

/** Création de classes en lot : un niveau, un nombre de divisions (6e A, 6e B…), effectif maximum commun. */
export function ClassroomForm({ api, academicYearId, levels, classrooms, onChanged }: {
  api: Api
  academicYearId: string
  levels: GradeLevel[]
  classrooms: Classroom[]
  onChanged: () => void
}) {
  const writer = useActionRunner()
  const [form, setForm] = useState({ gradeLevelId: '', count: '1', style: 'LETTERS' as 'LETTERS' | 'NUMBERS', maxStudents: '' })
  const level = levels.find((l) => l.id === form.gradeLevelId)
  const count = Number(form.count)
  const names = level
    ? excludeExistingNames(buildClassNames(level.name, count === 1 ? 1 : count, count === 1 ? 'LETTERS' : form.style), classrooms.map((c) => c.name))
    : []
  // Une seule division : le nom du niveau seul (« CP1 »), sans lettre.
  const finalNames = level && count === 1 ? excludeExistingNames([level.name], classrooms.map((c) => c.name)) : names

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!level) return
    const maxStudents = form.maxStudents ? Number(form.maxStudents) : null
    const ok = await writer.run(async () => {
      for (const name of finalNames) {
        expectData(await api.createClassroomAction({ academicYearId, gradeLevelId: level.id, name, maxStudents }))
      }
    }, finalNames.length > 1 ? `${finalNames.length} classes créées` : 'Classe créée')
    onChanged()
    if (ok) setForm({ ...form, count: '1' })
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Niveau">
          <select className={selectClass} value={form.gradeLevelId} onChange={(e) => setForm({ ...form, gradeLevelId: e.target.value })} required>
            <option value="">Choisir…</option>
            {levels.map((l) => <option key={l.id} value={l.id}>{l.cycle.name} · {l.name}</option>)}
          </select>
        </Field>
        <Field label="Nombre de classes">
          <input className={inputClass} type="number" min={1} max={26} value={form.count} onChange={(e) => setForm({ ...form, count: e.target.value })} required />
        </Field>
        <Field label="Noms">
          <select className={selectClass} value={form.style} onChange={(e) => setForm({ ...form, style: e.target.value as 'LETTERS' | 'NUMBERS' })}>
            <option value="LETTERS">A, B, C…</option>
            <option value="NUMBERS">1, 2, 3…</option>
          </select>
        </Field>
        <Field label="Effectif max (facultatif)">
          <input className={inputClass} type="number" min={1} value={form.maxStudents} onChange={(e) => setForm({ ...form, maxStudents: e.target.value })} />
        </Field>
      </div>
      {finalNames.length > 0 && <p className="text-xs text-[var(--muted)]">Seront créées : {finalNames.join(', ')}</p>}
      {level && finalNames.length === 0 && <p className="text-xs text-[var(--muted)]">Ces classes existent déjà.</p>}
      <FormError message={writer.error} />
      <button className={buttonClass} disabled={writer.busy || finalNames.length === 0}>Créer les classes</button>
    </form>
  )
}
