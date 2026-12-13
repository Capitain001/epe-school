import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateSeriesData } from './types'

export const createSeriesSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Requis'), v.maxLength(100)),
  description: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(255)))),
} satisfies Record<keyof CreateSeriesData, unknown>)

export type CreateSeriesInput = v.InferInput<typeof createSeriesSchema>
export type CreateSeriesOutput = v.InferOutput<typeof createSeriesSchema>

export const updateSeriesDataSchema = v.partial(createSeriesSchema)
export const updateSeriesSchema = validateWithId('seriesId', updateSeriesDataSchema)

export type UpdateSeriesInput = v.InferInput<typeof updateSeriesSchema>
export type UpdateSeriesOutput = v.InferOutput<typeof updateSeriesSchema>

export const removeSeriesSchema = v.object({
  seriesId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export type RemoveSeriesInput = v.InferInput<typeof removeSeriesSchema>
