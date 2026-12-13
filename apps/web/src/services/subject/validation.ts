import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateSubjectData } from './types'

export const createSubjectSchema = v.object({
  name: v.pipe(v.string(), v.trim(), v.minLength(1, 'Requis'), v.maxLength(100)),
  code: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(255)))),
  isOptional: v.optional(v.boolean()),
} satisfies Record<keyof CreateSubjectData, unknown>)

export type CreateSubjectInput = v.InferInput<typeof createSubjectSchema>
export type CreateSubjectOutput = v.InferOutput<typeof createSubjectSchema>

export const updateSubjectDataSchema = v.partial(createSubjectSchema)
export const updateSubjectSchema = validateWithId('subjectId', updateSubjectDataSchema)

export type UpdateSubjectInput = v.InferInput<typeof updateSubjectSchema>
export type UpdateSubjectOutput = v.InferOutput<typeof updateSubjectSchema>

export const removeSubjectSchema = v.object({
  subjectId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export type RemoveSubjectInput = v.InferInput<typeof removeSubjectSchema>
