import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateCycleData } from './types'

export const createCycleSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Requis'), v.maxLength(100)),
  order: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0, 'Ordre invalide'))),
} satisfies Record<keyof CreateCycleData, unknown>)

export type CreateCycleInput = v.InferInput<typeof createCycleSchema>
export type CreateCycleOutput = v.InferOutput<typeof createCycleSchema>

export const updateCycleDataSchema = v.partial(createCycleSchema)
export const updateCycleSchema = validateWithId('cycleId', updateCycleDataSchema)

export type UpdateCycleInput = v.InferInput<typeof updateCycleSchema>
export type UpdateCycleOutput = v.InferOutput<typeof updateCycleSchema>

export const removeCycleSchema = v.object({
  cycleId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export type RemoveCycleInput = v.InferInput<typeof removeCycleSchema>
