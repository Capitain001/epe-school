'use client'

import EntityManager from '@/components/structure/EntityManager'
import { num, optText, text } from '@/components/structure/values'
import { createCycleAction, deleteCycleAction, updateCycleAction, type GetCyclesDto } from '@/services/cycle'
import { createGradeLevelAction, deleteGradeLevelAction, updateGradeLevelAction, type GetGradeLevelsDto } from '@/services/grade-level'
import { createSeriesAction, deleteSeriesAction, updateSeriesAction, type GetSeriesListDto } from '@/services/series'

export function CyclesManager({ cycles }: { cycles: GetCyclesDto }) {
  return (
    <EntityManager
      title="Cycles"
      singular="un cycle"
      emptyText="Aucun cycle (ex. Collège, Lycée)."
      items={cycles}
      fields={[
        { name: 'name', label: 'Nom (ex. Collège)', required: true, maxLength: 100 },
        { name: 'order', label: 'Ordre d’affichage', type: 'number', min: 0, step: 1 },
      ]}
      describe={(cycle) => ({ title: cycle.name })}
      toValues={(cycle) => ({ name: cycle.name, order: String(cycle.order) })}
      onCreate={(v) => createCycleAction({ name: text(v.name), ...(v.order ? { order: num(v.order) } : {}) })}
      onUpdate={(id, v) => updateCycleAction({ cycleId: id, data: { name: text(v.name), ...(v.order ? { order: num(v.order) } : {}) } })}
      onDelete={(id) => deleteCycleAction({ cycleId: id })}
    />
  )
}

export function GradeLevelsManager({ levels, cycles }: { levels: GetGradeLevelsDto; cycles: GetCyclesDto }) {
  return (
    <EntityManager
      title="Niveaux"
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
      singular="une série"
      emptyText="Aucune série (utile au lycée : A4, C, D, F3…)."
      items={series}
      fields={[
        { name: 'name', label: 'Nom (ex. D)', required: true, maxLength: 100 },
        { name: 'description', label: 'Description', maxLength: 255 },
      ]}
      describe={(item) => ({ title: item.name, subtitle: item.description ?? undefined })}
      toValues={(item) => ({ name: item.name, description: item.description ?? '' })}
      onCreate={(v) => createSeriesAction({ name: text(v.name), description: optText(v.description) })}
      onUpdate={(id, v) => updateSeriesAction({ seriesId: id, data: { name: text(v.name), description: optText(v.description) } })}
      onDelete={(id) => deleteSeriesAction({ seriesId: id })}
    />
  )
}
