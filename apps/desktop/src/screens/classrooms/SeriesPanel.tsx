import { useState, type FormEvent } from 'react'
import { Badge, Field, FormError, Icon, SectionTitle, buttonClass, inputClass, secondaryButtonClass } from '@epe/ui'
import type { createApi } from '../../lib/api'
import { describeAddSeriesLabel, planSeriesAdditions } from '../../lib/classroomsLayout'
import { SERIES_PRESETS } from '../../lib/schoolStructure'
import { expectData, useActionRunner, type DataOf } from '../../lib/useApiData'

type Api = ReturnType<typeof createApi>
export type SeriesRow = DataOf<Api['getSeriesListAction']>[number]

type Props = {
  api: Api
  series: SeriesRow[]
  onChanged: () => void
}

/** Séries de l'école (A4, C, D…) : modèles de départ à cocher, série propre à l'école, suppression. Aucune série n'est écrite en dur. */
export function SeriesPanel({ api, series, onChanged }: Props) {
  const presetWriter = useActionRunner()
  const customWriter = useActionRunner()
  const removeWriter = useActionRunner()
  const [skipped, setSkipped] = useState<string[]>([])
  const [custom, setCustom] = useState({ name: '', description: '' })

  const pending = planSeriesAdditions(SERIES_PRESETS, series)
  const picked = pending.filter((preset) => !skipped.includes(preset.name))

  async function addPicked() {
    await presetWriter.run(async () => {
      for (const preset of picked) expectData(await api.createSeriesAction({ name: preset.name, description: preset.description }))
    }, 'Séries ajoutées')
    // Relecture même après un échec : les séries déjà créées doivent apparaître, et « Réessayer » ne propose que le reste.
    onChanged()
  }

  async function addCustom(event: FormEvent) {
    event.preventDefault()
    const ok = await customWriter.run(
      async () => expectData(await api.createSeriesAction({ name: custom.name, description: custom.description.trim() || null })),
      'Série ajoutée',
    )
    if (ok) setCustom({ name: '', description: '' })
    onChanged()
  }

  async function remove(seriesId: string) {
    await removeWriter.run(async () => expectData(await api.deleteSeriesAction({ seriesId })), 'Série supprimée')
    onChanged()
  }

  return (
    <section className="space-y-4">
      <SectionTitle>
        <span className="flex items-center gap-2">Séries {series.length > 0 && <Badge>{series.length}</Badge>}</span>
      </SectionTitle>
      <p className="text-sm text-[var(--muted)]">Les séries du lycée. Elles sont proposées à la création d’une classe.</p>

      {series.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {series.map((item) => (
            <span key={item.id} title={item.description ?? undefined} className="inline-flex h-6 items-center gap-1 rounded-xs bg-[var(--surface-hover)] pl-2 pr-1">
              {item.name}
              <button
                type="button"
                className="rounded-xs p-0.5 text-[var(--muted)] hover:text-[var(--danger)] disabled:opacity-50"
                disabled={removeWriter.busy}
                onClick={() => remove(item.id)}
                aria-label={`Supprimer la série ${item.name}`}
              >
                <Icon name="x" size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <FormError message={removeWriter.error} />

      {pending.length > 0 && (
        <fieldset className="space-y-3">
          <legend className="mb-2 text-sm text-[var(--muted)]">Séries de départ</legend>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            {pending.map((preset) => (
              <label key={preset.name} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={!skipped.includes(preset.name)}
                  onChange={(event) => setSkipped((list) => (event.target.checked ? list.filter((n) => n !== preset.name) : [...list, preset.name]))}
                />
                {preset.name}
                <span className="text-xs text-[var(--muted)]">({preset.description})</span>
              </label>
            ))}
            <button type="button" className={buttonClass} disabled={presetWriter.busy || picked.length === 0} onClick={addPicked}>
              {describeAddSeriesLabel(picked.length)}
            </button>
          </div>
          <FormError message={presetWriter.error} />
        </fieldset>
      )}

      <form onSubmit={addCustom} className="space-y-3">
        <p className="text-sm text-[var(--muted)]">Série propre à l’école</p>
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-40">
            <Field label="Nom">
              <input className={inputClass} value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} maxLength={100} required />
            </Field>
          </div>
          <div className="w-72">
            <Field label="Description">
              <input className={inputClass} value={custom.description} onChange={(e) => setCustom({ ...custom, description: e.target.value })} maxLength={255} placeholder="Facultatif" />
            </Field>
          </div>
          <button className={secondaryButtonClass} disabled={customWriter.busy}>Ajouter</button>
        </div>
        <FormError message={customWriter.error} />
      </form>
    </section>
  )
}
