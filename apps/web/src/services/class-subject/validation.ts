import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateClassSubjectData } from './types'

export const createClassSubjectSchema = v.object({
  classroomId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
  subjectId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
  teacherId: v.optional(v.nullable(v.pipe(v.string(), v.uuid('Identifiant invalide')))),
  coefficient: v.optional(v.pipe(v.number(), v.minValue(0.01, 'Coefficient invalide'))),
  hoursPerWeek: v.optional(v.nullable(v.pipe(v.number(), v.minValue(0.5, 'Volume horaire invalide')))),
} satisfies Record<keyof CreateClassSubjectData, unknown>)

export type CreateClassSubjectInput = v.InferInput<typeof createClassSubjectSchema>
export type CreateClassSubjectOutput = v.InferOutput<typeof createClassSubjectSchema>

export const updateClassSubjectDataSchema = v.partial(v.omit(createClassSubjectSchema, ['classroomId', 'subjectId']))
export const updateClassSubjectSchema = validateWithId('classSubjectId', updateClassSubjectDataSchema)

export type UpdateClassSubjectInput = v.InferInput<typeof updateClassSubjectSchema>
export type UpdateClassSubjectOutput = v.InferOutput<typeof updateClassSubjectSchema>

export const removeClassSubjectSchema = v.object({
  classSubjectId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export const classSubjectsFilterSchema = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export type RemoveClassSubjectInput = v.InferInput<typeof removeClassSubjectSchema>
