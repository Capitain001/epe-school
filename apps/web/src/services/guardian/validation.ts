import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import { GUARDIAN_RELATIONSHIPS } from '@/services/guardian-student/constants'
import type { CreateGuardianData, UpdateGuardianData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const personName = v.pipe(v.string(), v.trim(), v.minLength(1, 'Requis'), v.maxLength(100))
const occupation = v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(120))))

export const createGuardianSchema = v.object({
  firstName: personName,
  lastName: personName,
  occupation,
  studentId: id,
  relationship: v.picklist(GUARDIAN_RELATIONSHIPS, 'Lien de parenté invalide'),
  isPrimary: v.optional(v.boolean()),
  isFinancialResponsible: v.optional(v.boolean()),
  canPickUp: v.optional(v.boolean()),
  hasLegalCustody: v.optional(v.boolean()),
} satisfies Record<keyof CreateGuardianData, unknown>)

export type CreateGuardianInput = v.InferInput<typeof createGuardianSchema>
export type CreateGuardianOutput = v.InferOutput<typeof createGuardianSchema>

export const updateGuardianDataSchema = v.object({
  firstName: v.optional(personName),
  lastName: v.optional(personName),
  occupation,
} satisfies Record<keyof UpdateGuardianData, unknown>)

export type UpdateGuardianDataInput = v.InferInput<typeof updateGuardianDataSchema>
export type UpdateGuardianDataOutput = v.InferOutput<typeof updateGuardianDataSchema>

export const updateGuardianSchema = validateWithId('guardianId', updateGuardianDataSchema)

export type UpdateGuardianInput = v.InferInput<typeof updateGuardianSchema>
export type UpdateGuardianOutput = v.InferOutput<typeof updateGuardianSchema>

export const guardianIdSchema = id
