import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateTermData } from './types'

export const createTermSchema = v.object({
  academicYearId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Requis'), v.maxLength(100)),
  order: v.pipe(v.number(), v.integer(), v.minValue(1, 'Ordre invalide')),
  startDate: v.pipe(v.string(), v.isoDate('Date invalide'), v.transform((d) => new Date(`${d}T00:00:00.000Z`))),
  endDate: v.pipe(v.string(), v.isoDate('Date invalide'), v.transform((d) => new Date(`${d}T00:00:00.000Z`))),
} satisfies Record<keyof CreateTermData, unknown>)

export type CreateTermInput = v.InferInput<typeof createTermSchema>
export type CreateTermOutput = v.InferOutput<typeof createTermSchema>

export const updateTermDataSchema = v.partial(v.omit(createTermSchema, ['academicYearId']))
export const updateTermSchema = validateWithId('termId', updateTermDataSchema)

export type UpdateTermInput = v.InferInput<typeof updateTermSchema>
export type UpdateTermOutput = v.InferOutput<typeof updateTermSchema>

export const removeTermSchema = v.object({
  termId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export const termsFilterSchema = v.optional(v.pipe(v.string(), v.uuid('Identifiant invalide')))

export type RemoveTermInput = v.InferInput<typeof removeTermSchema>
