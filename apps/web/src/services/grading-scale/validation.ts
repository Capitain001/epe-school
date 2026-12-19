import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateGradingScaleData, UpdateGradingScaleData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const honorItem = v.object({
  min: v.pipe(v.number(), v.minValue(0, 'Seuil invalide')),
  label: v.pipe(v.string(), v.trim(), v.minLength(1, 'Libellé requis'), v.maxLength(60)),
})

export const createGradingScaleSchema = v.object({
  cycleId: v.optional(v.nullable(id)),
  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Nom requis'), v.maxLength(100)),
  maxScore: v.optional(v.pipe(v.number(), v.minValue(1, 'Barème invalide')), 20),
  passMark: v.optional(v.pipe(v.number(), v.minValue(0, 'Note de passage invalide')), 10),
  honors: v.array(honorItem),
} satisfies Record<keyof CreateGradingScaleData, unknown>)

export type CreateGradingScaleInput = v.InferInput<typeof createGradingScaleSchema>
export type CreateGradingScaleOutput = v.InferOutput<typeof createGradingScaleSchema>

export const updateGradingScaleDataSchema = v.object({
  cycleId: v.optional(v.nullable(id)),
  name: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1, 'Nom requis'), v.maxLength(100))),
  maxScore: v.optional(v.pipe(v.number(), v.minValue(1, 'Barème invalide'))),
  passMark: v.optional(v.pipe(v.number(), v.minValue(0, 'Note de passage invalide'))),
  honors: v.optional(v.array(honorItem)),
} satisfies Record<keyof UpdateGradingScaleData, unknown>)

export type UpdateGradingScaleDataInput = v.InferInput<typeof updateGradingScaleDataSchema>
export type UpdateGradingScaleDataOutput = v.InferOutput<typeof updateGradingScaleDataSchema>

export const updateGradingScaleSchema = validateWithId('gradingScaleId', updateGradingScaleDataSchema)

export type UpdateGradingScaleInput = v.InferInput<typeof updateGradingScaleSchema>
export type UpdateGradingScaleOutput = v.InferOutput<typeof updateGradingScaleSchema>

export const deleteGradingScaleSchema = v.object({ gradingScaleId: id })
export type DeleteGradingScaleInput = v.InferInput<typeof deleteGradingScaleSchema>
