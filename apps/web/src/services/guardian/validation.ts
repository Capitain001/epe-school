import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import { GUARDIAN_RELATIONSHIPS } from '@/services/guardian-student/constants'
import type { CreateGuardianData, UpdateGuardianData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const personName = v.pipe(v.string(), v.trim(), v.minLength(1, 'Requis'), v.maxLength(100))
const phone = v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(30, 'Téléphone trop long (30 max)'))))
const occupation = v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(120))))
const emergencyOrder = v.optional(
  v.nullable(v.pipe(v.number(), v.integer('Entier requis'), v.minValue(1, 'Minimum 1'), v.maxValue(20, 'Maximum 20'))),
)

export const createGuardianSchema = v.object({
  firstName: personName,
  lastName: personName,
  phone,
  occupation,
  studentId: id,
  relationship: v.picklist(GUARDIAN_RELATIONSHIPS, 'Lien de parenté invalide'),
  isPrimary: v.optional(v.boolean()),
  isFinancialResponsible: v.optional(v.boolean()),
  canPickUp: v.optional(v.boolean()),
  hasLegalCustody: v.optional(v.boolean()),
  livesWith: v.optional(v.boolean()),
  emergencyOrder,
} satisfies Record<keyof CreateGuardianData, unknown>)

export type CreateGuardianInput = v.InferInput<typeof createGuardianSchema>
export type CreateGuardianOutput = v.InferOutput<typeof createGuardianSchema>

export const updateGuardianDataSchema = v.object({
  firstName: v.optional(personName),
  lastName: v.optional(personName),
  phone,
  occupation,
} satisfies Record<keyof UpdateGuardianData, unknown>)

export type UpdateGuardianDataInput = v.InferInput<typeof updateGuardianDataSchema>
export type UpdateGuardianDataOutput = v.InferOutput<typeof updateGuardianDataSchema>

export const updateGuardianSchema = validateWithId('guardianId', updateGuardianDataSchema)

export type UpdateGuardianInput = v.InferInput<typeof updateGuardianSchema>
export type UpdateGuardianOutput = v.InferOutput<typeof updateGuardianSchema>

export const guardianIdSchema = id
