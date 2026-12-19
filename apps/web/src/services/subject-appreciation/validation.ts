import * as v from 'valibot'
import type { SaveSubjectAppreciationData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const saveSubjectAppreciationSchema = v.object({
  enrollmentId: id,
  subjectId: id,
  termId: id,
  authorId: id,
  text: v.pipe(v.string(), v.trim(), v.minLength(2, 'Appréciation requise'), v.maxLength(1000)),
} satisfies Record<keyof SaveSubjectAppreciationData, unknown>)

export type SaveSubjectAppreciationInput = v.InferInput<typeof saveSubjectAppreciationSchema>
export type SaveSubjectAppreciationOutput = v.InferOutput<typeof saveSubjectAppreciationSchema>

export const subjectAppreciationsFilterSchema = v.object({
  termId: id,
  classroomId: v.optional(id),
  enrollmentId: v.optional(id),
})
export type SubjectAppreciationsFilterInput = v.InferInput<typeof subjectAppreciationsFilterSchema>
