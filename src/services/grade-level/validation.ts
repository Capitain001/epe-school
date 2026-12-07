import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateGradeLevelData } from './types'

export const createGradeLevelSchema = v.object({
  cycleId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Requis'), v.maxLength(100)),
  order: v.optional(v.pipe(v.number(), v.integer(), v.minValue(0, 'Ordre invalide'))),
} satisfies Record<keyof CreateGradeLevelData, unknown>)

export type CreateGradeLevelInput = v.InferInput<typeof createGradeLevelSchema>
export type CreateGradeLevelOutput = v.InferOutput<typeof createGradeLevelSchema>

export const updateGradeLevelDataSchema = v.partial(createGradeLevelSchema)
export const updateGradeLevelSchema = validateWithId('gradeLevelId', updateGradeLevelDataSchema)

export type UpdateGradeLevelInput = v.InferInput<typeof updateGradeLevelSchema>
export type UpdateGradeLevelOutput = v.InferOutput<typeof updateGradeLevelSchema>

export const removeGradeLevelSchema = v.object({
  gradeLevelId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export type RemoveGradeLevelInput = v.InferInput<typeof removeGradeLevelSchema>
