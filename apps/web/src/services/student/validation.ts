import * as v from 'valibot'
import { Sex, StudentStatus } from '@/generated/prisma/browser'
import { validateWithId } from '@/utils/server/validation'
import { BIRTH_PLACE_MAX_LENGTH } from './policy'
import type { CreateStudentData, UpdateStudentData } from './types'

const name = v.pipe(v.string(), v.trim(), v.minLength(1, 'Requis'), v.maxLength(100))

export const createStudentSchema = v.object({
  firstName: name,
  lastName: name,
  sex: v.optional(v.nullable(v.enum(Sex))),
  dateOfBirth: v.optional(
    v.nullable(v.pipe(v.string(), v.isoDate('Date invalide'), v.transform((d) => new Date(`${d}T00:00:00.000Z`)))),
  ),
  birthPlace: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(BIRTH_PLACE_MAX_LENGTH, `Lieu de naissance trop long (${BIRTH_PLACE_MAX_LENGTH} max)`)))),
} satisfies Record<keyof CreateStudentData, unknown>)

export type CreateStudentInput = v.InferInput<typeof createStudentSchema>
export type CreateStudentOutput = v.InferOutput<typeof createStudentSchema>

export const updateStudentDataSchema = v.object({
  ...v.partial(createStudentSchema).entries,
  status: v.optional(v.enum(StudentStatus)),
} satisfies Record<keyof UpdateStudentData, unknown>)
export const updateStudentSchema = validateWithId('studentId', updateStudentDataSchema)

export type UpdateStudentDataInput = v.InferInput<typeof updateStudentDataSchema>
export type UpdateStudentDataOutput = v.InferOutput<typeof updateStudentDataSchema>
export type UpdateStudentInput = v.InferInput<typeof updateStudentSchema>
export type UpdateStudentOutput = v.InferOutput<typeof updateStudentSchema>

export const removeStudentSchema = v.object({
  studentId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export type RemoveStudentInput = v.InferInput<typeof removeStudentSchema>
