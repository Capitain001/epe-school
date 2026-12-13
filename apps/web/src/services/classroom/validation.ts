import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateClassroomData } from './types'

export const createClassroomSchema = v.object({
  academicYearId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
  gradeLevelId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
  seriesId: v.optional(v.nullable(v.pipe(v.string(), v.uuid('Identifiant invalide')))),
  mainTeacherId: v.optional(v.nullable(v.pipe(v.string(), v.uuid('Identifiant invalide')))),
  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Requis'), v.maxLength(100)),
  maxStudents: v.optional(v.nullable(v.pipe(v.number(), v.integer(), v.minValue(1, 'Effectif maximum invalide')))),
} satisfies Record<keyof CreateClassroomData, unknown>)

export type CreateClassroomInput = v.InferInput<typeof createClassroomSchema>
export type CreateClassroomOutput = v.InferOutput<typeof createClassroomSchema>

export const updateClassroomDataSchema = v.partial(v.omit(createClassroomSchema, ['academicYearId']))
export const updateClassroomSchema = validateWithId('classroomId', updateClassroomDataSchema)

export type UpdateClassroomInput = v.InferInput<typeof updateClassroomSchema>
export type UpdateClassroomOutput = v.InferOutput<typeof updateClassroomSchema>

export const removeClassroomSchema = v.object({
  classroomId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export const classroomsFilterSchema = v.optional(v.pipe(v.string(), v.uuid('Identifiant invalide')))

export type RemoveClassroomInput = v.InferInput<typeof removeClassroomSchema>
