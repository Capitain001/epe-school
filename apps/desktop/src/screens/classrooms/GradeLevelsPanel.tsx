import { useState, type FormEvent } from 'react'
import { Badge, Field, FormError, Icon, SectionTitle, buttonClass, inputClass, linkButtonClass, secondaryButtonClass, selectClass } from '@epe/ui'
import type { createApi } from '../../lib/api'
import { countPlannedLevels, describeAddLevelsLabel, groupLevelsByCycle, planPresetAdditions } from '../../lib/classroomsLayout'
import { CYCLE_PRESETS } from '../../lib/schoolStructure'
import { dataOf, expectData, useActionRunner, useApiData, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
type GradeLevel = DataOf<Api['getGradeLevelsAction']>[number]

type Props = {
  api: Api
  levels: GradeLevel[]
  /** Déplié : cycles standard, niveau personnalisé et suppression. Replié : simple récapitulatif par cycle. */
  expanded: boolean
  onToggleExpanded: () => void
  onChanged: () => void
}

/** Niveaux de l'école (primaire, collège, lycée) : récapitulatif par cycle, et en mode déplié ajout et suppression. */
export function GradeLevelsPanel({ api, levels, expanded, onToggleExpanded, onChanged }: Props) {
  const cycles = useApiData(() => api.getCyclesAction(), [api, levels.length])
  const cycleRows = dataOf(cycles.result) ?? []
  const presetWriter = useActionRunner()
  const customWriter = useActionRunner()
  const removeWriter = useActionRunner()
  const [skippedCycleNames, setSkippedCycleNames] = useState<string[]>([])
  const [custom, setCustom] = useState({ cycleId: '', name: '' })

  const pendingAdditions = planPresetAdditions(CYCLE_PRESETS, levels)
  const pickedAdditions = pendingAdditions.filter((addition) => !skippedCycleNames.includes(addition.cycleName))
  const groups = groupLevelsByCycle(levels)
  const hasLevels = levels.length > 0

  /** Relit les cycles à chaque appel : après un échec en cours de route, un cycle créé peut ne pas encore figurer dans la liste affichée. */
  async function findOrCreateCycle(name: string, order: number) {
    const current = dataOf(await api.getCyclesAction()) ?? []
    return current.find((cycle) => cycle.name === name) ?? expectData(await api.createCycleAction({ name, order }))
  }

  function togglePresetCycle(cycleName: string, checked: boolean) {
    setSkippedCycleNames((skipped) => (checked ? skipped.filter((name) => name !== cycleName) : [...skipped, cycleName]))
  }

  async function addPickedPresets() {
    await presetWriter.run(async () => {
      for (const addition of pickedAdditions) {
        const cycle = await findOrCreateCycle(addition.cycleName, addition.cycleOrder)
        for (const level of addition.levels) {
          expectData(await api.createGradeLevelAction({ cycleId: cycle.id, name: level.name, order: level.order }))
        }
      }
    }, 'Niveaux ajoutés')
    // Relecture même après un échec : les niveaux déjà créés doivent apparaître, et « Réessayer » ne propose que le reste.
    cycles.reload()
    onChanged()
  }

  async function addCustomLevel(event: FormEvent) {
    event.preventDefault()
    const ok = await customWriter.run(async () => {
      const cycleId = custom.cycleId || (await findOrCreateCycle('Autres niveaux', 9)).id
      expectData(await api.createGradeLevelAction({ cycleId, name: custom.name }))
    }, 'Niveau ajouté')
    if (ok) setCustom({ ...custom, name: '' })
    cycles.reload()
    onChanged()
  }

  async function removeLevel(gradeLevelId: string) {
    if (await removeWriter.run(async () => expectData(await api.deleteGradeLevelAction({ gradeLevelId })), 'Niveau supprimé')) onChanged()
  }

  return (
    <section className="space-y-4">
      <SectionTitle
        actions={hasLevels && (
          <button type="button" className={`${linkButtonClass} inline-flex items-center gap-1`} aria-expanded={expanded} onClick={onToggleExpanded}>
            {expanded ? 'Réduire' : 'Gérer les niveaux'}
            <Icon name="chevronDown" size={13} className={expanded ? 'rotate-180' : ''} />
          </button>
        )}
      >
        <span className="flex items-center gap-2">Niveaux {hasLevels && <Badge>{levels.length}</Badge>}</span>
      </SectionTitle>

      {!hasLevels && <p className="text-sm text-[var(--muted)]">Choisissez les cycles de votre école : les classes s’appuient sur ces niveaux.</p>}

      {hasLevels && (
        <div className="space-y-2 text-sm">
          {groups.map((group) => (
            <div key={group.cycleName} className="flex flex-wrap items-center gap-2">
              <span className="w-28 shrink-0 text-xs font-medium uppercase tracking-wide text-[var(--muted)]">{group.cycleName}</span>
              {group.levels.map((level) => (
                <span key={level.id} className={`inline-flex h-6 items-center gap-1 rounded-xs bg-[var(--surface-hover)] ${expanded ? 'pl-2 pr-1' : 'px-2'}`}>
                  {level.name}
                  {expanded && (
                    <button
                      type="button"
                      className="rounded-xs p-0.5 text-[var(--muted)] hover:text-[var(--danger)] disabled:opacity-50"
                      disabled={removeWriter.busy}
                      onClick={() => removeLevel(level.id)}
                      aria-label={`Supprimer ${level.name}`}
                    >
                      <Icon name="x" size={12} />
                    </button>
                  )}
                </span>
              ))}
            </div>
          ))}
          {expanded && <FormError message={removeWriter.error} />}
        </div>
      )}

      {expanded && (
        <div className="space-y-6 border-l-2 border-[var(--border)] pl-4">
          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm text-[var(--muted)]">Cycles standard</legend>
            {pendingAdditions.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">Tous les niveaux standard sont déjà ajoutés.</p>
            ) : (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                {pendingAdditions.map((addition) => (
                  <label key={addition.cycleName} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={!skippedCycleNames.includes(addition.cycleName)}
                      onChange={(event) => togglePresetCycle(addition.cycleName, event.target.checked)}
                    />
                    {addition.cycleName}
                    <span className="text-xs text-[var(--muted)]">({addition.levels.map((level) => level.name).join(', ')})</span>
                  </label>
                ))}
                <button
                  type="button"
                  className={buttonClass}
                  disabled={presetWriter.busy || pickedAdditions.length === 0}
                  onClick={addPickedPresets}
                >
                  {describeAddLevelsLabel(countPlannedLevels(pickedAdditions))}
                </button>
              </div>
            )}
            <FormError message={presetWriter.error} />
          </fieldset>

          <form onSubmit={addCustomLevel} className="space-y-3">
            <p className="text-sm text-[var(--muted)]">Niveau personnalisé</p>
            <div className="flex flex-wrap items-end gap-4">
              <div className="w-52">
                <Field label="Nom">
                  <input className={inputClass} value={custom.name} onChange={(event) => setCustom({ ...custom, name: event.target.value })} required />
                </Field>
              </div>
              <div className="w-52">
                <Field label="Cycle">
                  <select className={selectClass} value={custom.cycleId} onChange={(event) => setCustom({ ...custom, cycleId: event.target.value })}>
                    <option value="">Autres niveaux</option>
                    {cycleRows.map((cycle) => <option key={cycle.id} value={cycle.id}>{cycle.name}</option>)}
                  </select>
                </Field>
              </div>
              <button className={secondaryButtonClass} disabled={customWriter.busy}>Ajouter</button>
            </div>
            <FormError message={customWriter.error} />
          </form>
        </div>
      )}
    </section>
  )
}
