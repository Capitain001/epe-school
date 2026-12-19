import * as v from 'valibot'
import { INCIDENT_SEVERITIES } from './constants'
import type { CreateDisciplineIncidentData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const dateField = v.union([
  v.date(),
  v.pipe(v.string(), v.isoDate('Date invalide (AAAA-MM-JJ)'), v.transform((s) => new Date(`${s}T00:00:00.000Z`))),
])

export const createDisciplineIncidentSchema = v.object({
  enrollmentId: id,
  occurredAt: dateField,
  category: v.pipe(v.string(), v.trim(), v.minLength(2, 'Catégorie requise'), v.maxLength(120)),
  severity: v.picklist(INCIDENT_SEVERITIES, 'Gravité invalide'),
  description: v.pipe(v.string(), v.trim(), v.minLength(3, 'Description requise'), v.maxLength(3000)),
} satisfies Record<keyof CreateDisciplineIncidentData, unknown>)

export type CreateDisciplineIncidentInput = v.InferInput<typeof createDisciplineIncidentSchema>
export type CreateDisciplineIncidentOutput = v.InferOutput<typeof createDisciplineIncidentSchema>

export const removeDisciplineIncidentSchema = v.object({ incidentId: id })
export type RemoveDisciplineIncidentInput = v.InferInput<typeof removeDisciplineIncidentSchema>

export const disciplineIncidentsFilterSchema = v.optional(id)
