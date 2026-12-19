import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import { EMPLOYMENT_TYPES } from './constants'
import type { CreateTeacherData, UpdateTeacherData } from './types'

const personName = v.pipe(v.string(), v.trim(), v.minLength(1, 'Requis'), v.maxLength(100))
const optionalDate = v.optional(
  v.nullable(
    v.union([
      v.date(),
      v.pipe(v.string(), v.isoDate('Date invalide (AAAA-MM-JJ)'), v.transform((s) => new Date(`${s}T00:00:00.000Z`))),
    ]),
  ),
)
const optionalEmploymentType = v.optional(v.nullable(v.picklist(EMPLOYMENT_TYPES, 'Type de contrat invalide')))

export const createTeacherSchema = v.object({
  firstName: personName,
  lastName: personName,
  email: v.pipe(v.string(), v.trim(), v.toLowerCase(), v.email('Email invalide')),
  passwordMode: v.optional(v.picklist(['GENERATED', 'FIXED'], 'Mode de mot de passe invalide'), 'GENERATED'),
  password: v.optional(v.string()),
  hireDate: optionalDate,
  employmentType: optionalEmploymentType,
} satisfies Record<keyof CreateTeacherData, unknown>)

export type CreateTeacherInput = v.InferInput<typeof createTeacherSchema>
export type CreateTeacherOutput = v.InferOutput<typeof createTeacherSchema>

export const updateTeacherDataSchema = v.object({
  hireDate: optionalDate,
  employmentType: optionalEmploymentType,
} satisfies Record<keyof UpdateTeacherData, unknown>)

export type UpdateTeacherDataInput = v.InferInput<typeof updateTeacherDataSchema>
export type UpdateTeacherDataOutput = v.InferOutput<typeof updateTeacherDataSchema>

export const updateTeacherSchema = validateWithId('teacherId', updateTeacherDataSchema)

export type UpdateTeacherInput = v.InferInput<typeof updateTeacherSchema>
export type UpdateTeacherOutput = v.InferOutput<typeof updateTeacherSchema>

export const removeTeacherSchema = v.object({
  teacherId: v.pipe(v.string(), v.uuid('Identifiant invalide')),
})

export type RemoveTeacherInput = v.InferInput<typeof removeTeacherSchema>
