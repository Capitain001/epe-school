'use client'

import EntityManager from '@/components/structure/EntityManager'
import { num, optText, text } from '@/components/structure/values'
import { createCycleAction, deleteCycleAction, updateCycleAction, type GetCyclesDto } from '@/services/cycle'
import { createGradeLevelAction, deleteGradeLevelAction, updateGradeLevelAction, type GetGradeLevelsDto } from '@/services/grade-level'
import { createSeriesAction, deleteSeriesAction, updateSeriesAction, type GetSeriesListDto } from '@/services/series'

const cyclePresets = [
  { name: 'Maternelle', order: 1 },
  { name: 'Primaire', order: 2 },
  { name: 'Collège', order: 3 },
  { name: 'Lycée', order: 4 },
]

export function CyclesManager({ cycles }: { cycles: GetCyclesDto }) {
  return (
    <EntityManager
      title="Cycles"
      heading
      searchable={false}
      columns={[
        { header: 'Cycle', cell: (c) => c.name },
        { header: 'Ordre', cell: (c) => String(c.order), className: 'text-muted-foreground' },
      ]}
      singular="un cycle"
      emptyText="Aucun cycle (ex. Collège, Lycée)."
      items={cycles}
      fields={[
        {
          name: 'presetNames',
          label: 'Cycles classiques',
          type: 'checkboxes',
          createOnly: true,
          fullWidth: true,
          collapsible: true,
          options: cyclePresets.map((preset) => ({
            value: preset.name,
            label: preset.name,
            disabled: cycles.some((cycle) => cycle.name.trim().toLowerCase() === preset.name.toLowerCase()),
          })),
        },
        { name: 'customName', label: 'Nom personnalisé', createOnly: true, maxLength: 100, fullWidth: true },
        { name: 'name', label: 'Nom du cycle', required: true, maxLength: 100, editOnly: true },
        { name: 'order', label: 'Ordre d’affichage', type: 'number', min: 0, step: 1, editOnly: true },
      ]}
      describe={(cycle) => ({ title: cycle.name })}
      toValues={(cycle) => ({ name: cycle.name, order: String(cycle.order), presetNames: '', customName: '' })}
      onCreate={async (v) => {
        const selectedNames = v.presetNames ? v.presetNames.split(',') : []
        const existingNames = new Set(cycles.map((cycle) => cycle.name.trim().toLowerCase()))
        const selectedPresets = cyclePresets.filter(
          (preset) => selectedNames.includes(preset.name) && !existingNames.has(preset.name.toLowerCase()),
        )
        const customName = text(v.customName)
        const names = [
          ...selectedPresets.map((preset) => ({ name: preset.name, order: preset.order })),
          ...(customName && !existingNames.has(customName.toLowerCase())
            ? [{ name: customName, order: Math.max(0, ...cycles.map((cycle) => cycle.order)) + 1 }]
            : []),
        ]

        if (names.length === 0) {
          return { error: 'Sélectionnez un cycle classique ou renseignez un nom.' }
        }

        const results = await Promise.all(
          names.map(({ name, order }) => createCycleAction({ name, order })),
        )
        const failed = results.find((result) => 'error' in result)
        if (failed && 'error' in failed) return failed
        const created = results.flatMap((result) => ('data' in result ? [result.data] : []))
        return { data: created }
      }}
      onUpdate={(id, v) => updateCycleAction({ cycleId: id, data: { name: text(v.name), ...(v.order ? { order: num(v.order) } : {}) } })}
      onDelete={(id) => deleteCycleAction({ cycleId: id })}
    />
  )
}

export function GradeLevelsManager({ levels, cycles }: { levels: GetGradeLevelsDto; cycles: GetCyclesDto }) {
  return (
    <EntityManager
      title="Niveaux"
      heading
      columns={[
        { header: 'Niveau', cell: (l) => l.name },
        { header: 'Cycle', cell: (l) => l.cycle.name, className: 'text-muted-foreground' },
        { header: 'Ordre', cell: (l) => String(l.order), className: 'text-muted-foreground' },
      ]}
      singular="un niveau"
      emptyText="Aucun niveau (ex. 6e, 2nde, Tle)."
      items={levels}
      fields={[
        { name: 'cycleId', label: 'Cycle', type: 'select', required: true, options: cycles.map((c) => ({ value: c.id, label: c.name })) },
        { name: 'name', label: 'Nom (ex. 6e)', required: true, maxLength: 100 },
        { name: 'order', label: 'Ordre d’affichage', type: 'number', min: 0, step: 1 },
      ]}
      describe={(level) => ({ title: level.name, subtitle: level.cycle.name })}
      toValues={(level) => ({ cycleId: level.cycleId, name: level.name, order: String(level.order) })}
      onCreate={(v) => createGradeLevelAction({ cycleId: v.cycleId, name: text(v.name), ...(v.order ? { order: num(v.order) } : {}) })}
      onUpdate={(id, v) =>
        updateGradeLevelAction({ gradeLevelId: id, data: { cycleId: v.cycleId, name: text(v.name), ...(v.order ? { order: num(v.order) } : {}) } })
      }
      onDelete={(id) => deleteGradeLevelAction({ gradeLevelId: id })}
    />
  )
}

export function SeriesManager({ series }: { series: GetSeriesListDto }) {
  return (
    <EntityManager
      title="Séries"
      heading
      searchable={false}
      columns={[
        { header: 'Série', cell: (s) => s.name },
        { header: 'Description', cell: (s) => s.description ?? '—', className: 'text-muted-foreground' },
      ]}
      singular="une série"
      emptyText="Aucune série (utile au lycée : A4, C, D, F3…)."
      items={series}
      fields={[
        {
          name: 'bulkNames',
          label: 'Séries classiques',
          type: 'checkboxes',
          createOnly: true,
          fullWidth: true,
          collapsible: true,
          options: [
            { value: '9A', label: '9A', disabled: series.some((item) => item.name.toLowerCase() === '9a') },
            { value: '9B', label: '9B', disabled: series.some((item) => item.name.toLowerCase() === '9b') },
            { value: '9C', label: '9C', disabled: series.some((item) => item.name.toLowerCase() === '9c') },
            { value: '9D', label: '9D', disabled: series.some((item) => item.name.toLowerCase() === '9d') },
            { value: 'A', label: 'A', disabled: series.some((item) => item.name.toLowerCase() === 'a') },
            { value: 'B', label: 'B', disabled: series.some((item) => item.name.toLowerCase() === 'b') },
            { value: 'C', label: 'C', disabled: series.some((item) => item.name.toLowerCase() === 'c') },
            { value: 'D', label: 'D', disabled: series.some((item) => item.name.toLowerCase() === 'd') },
            { value: 'E', label: 'E', disabled: series.some((item) => item.name.toLowerCase() === 'e') },
            { value: 'F', label: 'F', disabled: series.some((item) => item.name.toLowerCase() === 'f') },
          ],
        },
        { name: 'customName', label: 'Nom personnalisé', createOnly: true, maxLength: 100, fullWidth: true },
        { name: 'name', label: 'Nom (ex. D)', required: true, maxLength: 100, editOnly: true },
        { name: 'description', label: 'Description', maxLength: 255, editOnly: true },
      ]}
      describe={(item) => ({ title: item.name, subtitle: item.description ?? undefined })}
      toValues={(item) => ({ name: item.name, description: item.description ?? '', bulkNames: '', customName: '' })}
      onCreate={async (v) => {
        const names = [
          ...(v.bulkNames ? v.bulkNames.split(',') : []),
          text(v.customName),
        ]
          .map(text)
          .filter(Boolean)
          .filter((name, index, all) => all.indexOf(name) === index)

        if (names.length === 0) {
          return { error: 'Sélectionnez au moins une série ou renseignez un nom.' }
        }

        const existing = new Set(series.map((item) => item.name.trim().toLowerCase()))
        const missingNames = names.filter((name) => !existing.has(name.toLowerCase()))
        if (missingNames.length === 0) {
          return { error: 'Toutes ces séries existent déjà.' }
        }

        const results = await Promise.all(
          missingNames.map((name) => createSeriesAction({ name, description: null })),
        )
        const failed = results.find((result) => 'error' in result)
        if (failed && 'error' in failed) return failed
        const created = results.flatMap((result) => ('data' in result ? [result.data] : []))
        return { data: created }
      }}
      onUpdate={(id, v) => updateSeriesAction({ seriesId: id, data: { name: text(v.name), description: optText(v.description) } })}
      onDelete={(id) => deleteSeriesAction({ seriesId: id })}
    />
  )
}
