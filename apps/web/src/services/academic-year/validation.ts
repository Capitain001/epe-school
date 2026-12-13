import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateAcademicYearData } from './types'

const dateSchema = v.pipe(
  v.string(),
  v.isoDate('Date invalide'),
  v.transform((date) => new Date(`${date}T00:00:00.000Z`)),
)

const academicYearDataSchema = v.object({
  startDate: dateSchema,
  endDate: dateSchema,
  suffix: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(20, 'Le suffixe ne peut pas dépasser 20 caractères'))),
} satisfies Record<keyof CreateAcademicYearData, unknown>)

export const createAcademicYearSchema = academicYearDataSchema
export type CreateAcademicYearInput = v.InferInput<typeof academicYearDataSchema>
export type CreateAcademicYearOutput = v.InferOutput<typeof academicYearDataSchema>

export const updateAcademicYearDataSchema = academicYearDataSchema
export const updateAcademicYearSchema = validateWithId('academicYearId', updateAcademicYearDataSchema)

export type UpdateAcademicYearInput = v.InferInput<typeof updateAcademicYearSchema>
export type UpdateAcademicYearOutput = v.InferOutput<typeof updateAcademicYearSchema>

export const setCurrentAcademicYearSchema = v.object({
  academicYearId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export type SetCurrentAcademicYearInput = v.InferInput<typeof setCurrentAcademicYearSchema>
