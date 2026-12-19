import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateFeeStructureData, UpdateFeeStructureData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const createFeeStructureSchema = v.object({
  academicYearId: id,
  gradeLevelId: v.optional(v.nullable(id)),
  seriesId: v.optional(v.nullable(id)),
  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Libellé requis'), v.maxLength(160)),
  amount: v.pipe(v.number(), v.minValue(0.01, 'Montant positif requis')),
} satisfies Record<keyof CreateFeeStructureData, unknown>)

export type CreateFeeStructureInput = v.InferInput<typeof createFeeStructureSchema>
export type CreateFeeStructureOutput = v.InferOutput<typeof createFeeStructureSchema>

export const updateFeeStructureDataSchema = v.object({
  gradeLevelId: v.optional(v.nullable(id)),
  seriesId: v.optional(v.nullable(id)),
  name: v.optional(v.pipe(v.string(), v.trim(), v.minLength(1, 'Libellé requis'), v.maxLength(160))),
  amount: v.optional(v.pipe(v.number(), v.minValue(0.01, 'Montant positif requis'))),
} satisfies Record<keyof UpdateFeeStructureData, unknown>)

export type UpdateFeeStructureDataInput = v.InferInput<typeof updateFeeStructureDataSchema>
export type UpdateFeeStructureDataOutput = v.InferOutput<typeof updateFeeStructureDataSchema>

export const updateFeeStructureSchema = validateWithId('feeStructureId', updateFeeStructureDataSchema)

export type UpdateFeeStructureInput = v.InferInput<typeof updateFeeStructureSchema>
export type UpdateFeeStructureOutput = v.InferOutput<typeof updateFeeStructureSchema>

export const removeFeeStructureSchema = v.object({ feeStructureId: id })
export type RemoveFeeStructureInput = v.InferInput<typeof removeFeeStructureSchema>

export const feeStructuresFilterSchema = v.optional(id)
