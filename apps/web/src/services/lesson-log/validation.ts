import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { CreateLessonLogData, UpdateLessonLogData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const dateField = v.union([
  v.date(),
  v.pipe(v.string(), v.isoDate('Date invalide (AAAA-MM-JJ)'), v.transform((s) => new Date(`${s}T00:00:00.000Z`))),
])
const optionalDate = v.optional(v.nullable(dateField))

export const createLessonLogSchema = v.object({
  slotId: id,
  date: dateField,
  content: v.pipe(v.string(), v.trim(), v.minLength(2, 'Contenu du cours requis'), v.maxLength(4000)),
  homework: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(2000)))),
  dueDate: optionalDate,
  authorId: id,
} satisfies Record<keyof CreateLessonLogData, unknown>)

export type CreateLessonLogInput = v.InferInput<typeof createLessonLogSchema>
export type CreateLessonLogOutput = v.InferOutput<typeof createLessonLogSchema>

export const updateLessonLogDataSchema = v.object({
  content: v.optional(v.pipe(v.string(), v.trim(), v.minLength(2, 'Contenu du cours requis'), v.maxLength(4000))),
  homework: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(2000)))),
  dueDate: optionalDate,
} satisfies Record<keyof UpdateLessonLogData, unknown>)

export type UpdateLessonLogDataInput = v.InferInput<typeof updateLessonLogDataSchema>
export type UpdateLessonLogDataOutput = v.InferOutput<typeof updateLessonLogDataSchema>

export const updateLessonLogSchema = validateWithId('lessonLogId', updateLessonLogDataSchema)

export type UpdateLessonLogInput = v.InferInput<typeof updateLessonLogSchema>
export type UpdateLessonLogOutput = v.InferOutput<typeof updateLessonLogSchema>

export const deleteLessonLogSchema = v.object({ lessonLogId: id })
export type DeleteLessonLogInput = v.InferInput<typeof deleteLessonLogSchema>

export const lessonLogsFilterSchema = v.optional(id)
