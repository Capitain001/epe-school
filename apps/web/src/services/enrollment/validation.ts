import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { ChangeEnrollmentClassData, CreateEnrollmentData } from './types'

const id = v.pipe(v.string(), v.uuid('ID invalide'))

export const createEnrollmentSchema = v.object({
  studentId: id,
  classroomId: id,
  isRepeater: v.optional(v.boolean()),
} satisfies Record<keyof CreateEnrollmentData, unknown>)

export type CreateEnrollmentInput = v.InferInput<typeof createEnrollmentSchema>
export type CreateEnrollmentOutput = v.InferOutput<typeof createEnrollmentSchema>

export const changeEnrollmentClassDataSchema = v.object({
  classroomId: id,
} satisfies Record<keyof ChangeEnrollmentClassData, unknown>)
export const changeEnrollmentClassSchema = validateWithId('enrollmentId', changeEnrollmentClassDataSchema)

export type ChangeEnrollmentClassDataInput = v.InferInput<typeof changeEnrollmentClassDataSchema>
export type ChangeEnrollmentClassDataOutput = v.InferOutput<typeof changeEnrollmentClassDataSchema>
export type ChangeEnrollmentClassInput = v.InferInput<typeof changeEnrollmentClassSchema>
export type ChangeEnrollmentClassOutput = v.InferOutput<typeof changeEnrollmentClassSchema>

export const withdrawEnrollmentSchema = v.object({ enrollmentId: id })
export type WithdrawEnrollmentInput = v.InferInput<typeof withdrawEnrollmentSchema>
