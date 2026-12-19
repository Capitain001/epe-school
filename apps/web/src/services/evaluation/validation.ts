import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import { EVALUATION_TYPES } from './constants'
import type { CreateEvaluationData, UpdateEvaluationData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const optionalDate = v.optional(
  v.nullable(
    v.union([
      v.date(),
      v.pipe(v.string(), v.isoDate('Date invalide (AAAA-MM-JJ)'), v.transform((s) => new Date(`${s}T00:00:00.000Z`))),
    ]),
  ),
)

export const createEvaluationSchema = v.object({
  classroomId: id,
  subjectId: id,
  termId: id,
  type: v.picklist(EVALUATION_TYPES, 'Type d’évaluation invalide'),
  title: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(160)))),
  coefficient: v.optional(v.pipe(v.number(), v.minValue(0.1, 'Coefficient invalide')), 1),
  maxScore: v.optional(v.pipe(v.number(), v.minValue(1, 'Barème invalide')), 20),
  heldAt: optionalDate,
} satisfies Record<keyof CreateEvaluationData, unknown>)

export type CreateEvaluationInput = v.InferInput<typeof createEvaluationSchema>
export type CreateEvaluationOutput = v.InferOutput<typeof createEvaluationSchema>

export const updateEvaluationDataSchema = v.object({
  type: v.optional(v.picklist(EVALUATION_TYPES, 'Type d’évaluation invalide')),
  title: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(160)))),
  coefficient: v.optional(v.pipe(v.number(), v.minValue(0.1, 'Coefficient invalide'))),
  maxScore: v.optional(v.pipe(v.number(), v.minValue(1, 'Barème invalide'))),
  heldAt: optionalDate,
} satisfies Record<keyof UpdateEvaluationData, unknown>)

export type UpdateEvaluationDataInput = v.InferInput<typeof updateEvaluationDataSchema>
export type UpdateEvaluationDataOutput = v.InferOutput<typeof updateEvaluationDataSchema>

export const updateEvaluationSchema = validateWithId('evaluationId', updateEvaluationDataSchema)

export type UpdateEvaluationInput = v.InferInput<typeof updateEvaluationSchema>
export type UpdateEvaluationOutput = v.InferOutput<typeof updateEvaluationSchema>

export const evaluationIdSchema = v.object({ evaluationId: id })
export type EvaluationIdInput = v.InferInput<typeof evaluationIdSchema>

export const evaluationsFilterSchema = v.optional(
  v.object({
    classroomId: v.optional(id),
    termId: v.optional(id),
    subjectId: v.optional(id),
  }),
)
export type EvaluationsFilterInput = v.InferInput<typeof evaluationsFilterSchema>
