import * as v from 'valibot'
import type { CreateTeacherSubjectData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const createTeacherSubjectSchema = v.object({
  teacherId: id,
  subjectId: id,
} satisfies Record<keyof CreateTeacherSubjectData, unknown>)

export type CreateTeacherSubjectInput = v.InferInput<typeof createTeacherSubjectSchema>
export type CreateTeacherSubjectOutput = v.InferOutput<typeof createTeacherSubjectSchema>

export const deleteTeacherSubjectSchema = v.object({ teacherSubjectId: id })
export type DeleteTeacherSubjectInput = v.InferInput<typeof deleteTeacherSubjectSchema>

export const teacherSubjectsFilterSchema = v.optional(id)
