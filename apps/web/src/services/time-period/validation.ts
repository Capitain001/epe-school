import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateTimePeriodData, UpdateTimePeriodData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const time = v.pipe(v.string(), v.regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Heure invalide (HH:mm)'))

export const createTimePeriodSchema = v.object({
  label: v.pipe(v.string(), v.trim(), v.minLength(1, 'Libellé requis'), v.maxLength(50)),
  order: v.pipe(v.number(), v.integer(), v.minValue(1, 'Ordre invalide')),
  startTime: time,
  endTime: time,
  isBreak: v.optional(v.boolean()),
} satisfies Record<keyof CreateTimePeriodData, unknown>)

export type CreateTimePeriodInput = v.InferInput<typeof createTimePeriodSchema>
export type CreateTimePeriodOutput = v.InferOutput<typeof createTimePeriodSchema>

export const updateTimePeriodDataSchema = v.object({
  label: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1, 'Libellé requis'), v.maxLength(50))),
  order: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1, 'Ordre invalide'))),
  startTime: v.optional(time),
  endTime: v.optional(time),
  isBreak: v.optional(v.boolean()),
} satisfies Record<keyof UpdateTimePeriodData, unknown>)

export type UpdateTimePeriodDataInput = v.InferInput<typeof updateTimePeriodDataSchema>
export type UpdateTimePeriodDataOutput = v.InferOutput<typeof updateTimePeriodDataSchema>

export const updateTimePeriodSchema = validateWithId('timePeriodId', updateTimePeriodDataSchema)

export type UpdateTimePeriodInput = v.InferInput<typeof updateTimePeriodSchema>
export type UpdateTimePeriodOutput = v.InferOutput<typeof updateTimePeriodSchema>

export const deleteTimePeriodSchema = v.object({ timePeriodId: id })
export type DeleteTimePeriodInput = v.InferInput<typeof deleteTimePeriodSchema>
