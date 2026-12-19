import * as v from 'valibot'
import { SANCTION_TYPES } from './constants'
import type { CreateDisciplineSanctionData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const optionalDate = v.optional(
  v.nullable(
    v.union([
      v.date(),
      v.pipe(v.string(), v.isoDate('Date invalide (AAAA-MM-JJ)'), v.transform((s) => new Date(`${s}T00:00:00.000Z`))),
    ]),
  ),
)

export const createDisciplineSanctionSchema = v.object({
  incidentId: id,
  type: v.picklist(SANCTION_TYPES, 'Type de sanction invalide'),
  startDate: optionalDate,
  endDate: optionalDate,
  note: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(1000)))),
} satisfies Record<keyof CreateDisciplineSanctionData, unknown>)

export type CreateDisciplineSanctionInput = v.InferInput<typeof createDisciplineSanctionSchema>
export type CreateDisciplineSanctionOutput = v.InferOutput<typeof createDisciplineSanctionSchema>

export const sanctionIdSchema = v.object({ sanctionId: id })
export type SanctionIdInput = v.InferInput<typeof sanctionIdSchema>

export const disciplineSanctionsFilterSchema = v.optional(id)
