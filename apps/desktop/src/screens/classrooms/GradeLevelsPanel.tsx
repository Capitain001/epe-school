import { useState, type FormEvent } from 'react'
import { EmptyState, Field, FormError, Icon, buttonClass, inputClass, selectClass } from '@epe/client/ui'
import type { createApi } from '../../lib/api'
import { CYCLE_PRESETS } from '../../lib/schoolStructure'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type GradeLevel = DataOf<Api['getGradeLevelsAction']>[number]

/** Niveaux de l'école (primaire, collège, lycée) : modèles en un clic, ajout libre, suppression. */
export function GradeLevelsPanel({ api, levels, onChanged }: { api: Api; levels: GradeLevel[]; onChanged: () => void }) {
  const cycles = useApiData(() => api.getCyclesAction(), [api, levels.length])
  const cycleRows = dataOf(cycles.result) ?? []
  const writer = useActionRunner()
  const [picked, setPicked] = useState<string[]>(['Primaire', 'Collège', 'Lycée'])
  const [custom, setCustom] = useState({ cycleId: '', name: '' })

  async function ensureCycle(name: string, order: number) {
    const found = cycleRows.find((cycle) => cycle.name === name)
    return found ?? expectData(await api.createCycleAction({ name, order }))
  }

  async function addPresets() {
    await writer.run(async () => {
      for (const [index, preset] of CYCLE_PRESETS.entries()) {
        if (!picked.includes(preset.name)) continue
        const cycle = await ensureCycle(preset.name, index)
        const taken = new Set(levels.filter((l) => l.cycleId === cycle.id).map((l) => l.name))
        for (const [order, name] of preset.levels.entries()) {
          if (!taken.has(name)) expectData(await api.createGradeLevelAction({ cycleId: cycle.id, name, order }))
        }
      }
    }, 'Niveaux ajoutés')
    onChanged()
  }

  async function addCustom(event: FormEvent) {
    event.preventDefault()
    const ok = await writer.run(async () => {
      const cycleId = custom.cycleId || (await ensureCycle('Autres niveaux', 9)).id
      expectData(await api.createGradeLevelAction({ cycleId, name: custom.name }))
    }, 'Niveau ajouté')
    if (ok) setCustom({ ...custom, name: '' })
    cycles.reload()
    onChanged()
  }

  async function remove(gradeLevelId: string) {
    if (await writer.run(async () => expectData(await api.deleteGradeLevelAction({ gradeLevelId })), 'Niveau supprimé')) onChanged()
  }

  const byCycle = new Map<string, GradeLevel[]>()
  for (const level of levels) byCycle.set(level.cycle.name, [...(byCycle.get(level.cycle.name) ?? []), level])

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold">Niveaux</h2>
      <FormError message={writer.error} />
      <fieldset className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        {CYCLE_PRESETS.map((preset) => (
          <label key={preset.name} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={picked.includes(preset.name)}
              onChange={(e) => setPicked(e.target.checked ? [...picked, preset.name] : picked.filter((n) => n !== preset.name))}
            />
            {preset.name} <span className="text-xs text-[var(--muted)]">({preset.levels.join(', ')})</span>
          </label>
        ))}
        <button className={buttonClass} disabled={writer.busy || picked.length === 0} onClick={addPresets} type="button">
          Ajouter ces niveaux
        </button>
      </fieldset>
      <form onSubmit={addCustom} className="flex flex-wrap items-end gap-4">
        <Field label="Autre niveau">
          <input className={inputClass} value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} required />
        </Field>
        <Field label="Cycle">
          <select className={selectClass} value={custom.cycleId} onChange={(e) => setCustom({ ...custom, cycleId: e.target.value })}>
            <option value="">Autres niveaux</option>
            {cycleRows.map((cycle) => <option key={cycle.id} value={cycle.id}>{cycle.name}</option>)}
          </select>
        </Field>
        <button className={buttonClass} disabled={writer.busy}>Ajouter</button>
      </form>
      {levels.length === 0 && <EmptyState icon="classes" title="Aucun niveau" hint="Cochez vos cycles ci-dessus puis ajoutez-les : les classes s’appuient dessus." />}
      <div className="space-y-2 text-sm">
        {[...byCycle.entries()].map(([cycle, list]) => (
          <div key={cycle} className="flex flex-wrap items-center gap-2">
            <span className="w-28 shrink-0 text-xs font-medium uppercase tracking-wide text-[var(--muted)]">{cycle}</span>
            {list.map((level) => (
              <span key={level.id} className="inline-flex h-6 items-center gap-1 rounded-xs bg-[var(--surface-hover)] pl-2 pr-1">
                {level.name}
                <button
                  className="rounded-xs p-0.5 text-[var(--muted)] hover:text-[var(--danger)] disabled:opacity-50"
                  disabled={writer.busy}
                  onClick={() => remove(level.id)}
                  aria-label={`Supprimer ${level.name}`}
                >
                  <Icon name="x" size={12} />
                </button>
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}
