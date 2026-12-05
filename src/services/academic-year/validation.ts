import * as v from 'valibot'
import type { CreateAcademicYearData } from './types'

const dateSchema = v.pipe(
  v.string(),
  v.isoDate('Date invalide'),
  v.transform((date) => new Date(`${date}T00:00:00.000Z`)),
)

export const createAcademicYearSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Nom requis'), v.maxLength(30)),
  startDate: dateSchema,
  endDate: dateSchema,
} satisfies Record<keyof CreateAcademicYearData, unknown>)

export type CreateAcademicYearInput = v.InferInput<typeof createAcademicYearSchema>
export type CreateAcademicYearOutput = v.InferOutput<typeof createAcademicYearSchema>

export const setCurrentAcademicYearSchema = v.object({
  academicYearId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export type SetCurrentAcademicYearInput = v.InferInput<typeof setCurrentAcademicYearSchema>
