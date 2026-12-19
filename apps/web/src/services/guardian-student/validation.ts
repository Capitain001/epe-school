import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import { GUARDIAN_RELATIONSHIPS } from './constants'
import type { CreateGuardianStudentData, UpdateGuardianStudentData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const createGuardianStudentSchema = v.object({
  guardianId: id,
  studentId: id,
  relationship: v.picklist(GUARDIAN_RELATIONSHIPS, 'Lien de parenté invalide'),
  isPrimary: v.optional(v.boolean()),
  isFinancialResponsible: v.optional(v.boolean()),
  canPickUp: v.optional(v.boolean()),
  hasLegalCustody: v.optional(v.boolean()),
} satisfies Record<keyof CreateGuardianStudentData, unknown>)

export type CreateGuardianStudentInput = v.InferInput<typeof createGuardianStudentSchema>
export type CreateGuardianStudentOutput = v.InferOutput<typeof createGuardianStudentSchema>

export const updateGuardianStudentDataSchema = v.object({
  relationship: v.optional(v.picklist(GUARDIAN_RELATIONSHIPS, 'Lien de parenté invalide')),
  isPrimary: v.optional(v.boolean()),
  isFinancialResponsible: v.optional(v.boolean()),
  canPickUp: v.optional(v.boolean()),
  hasLegalCustody: v.optional(v.boolean()),
} satisfies Record<keyof UpdateGuardianStudentData, unknown>)

export type UpdateGuardianStudentDataInput = v.InferInput<typeof updateGuardianStudentDataSchema>
export type UpdateGuardianStudentDataOutput = v.InferOutput<typeof updateGuardianStudentDataSchema>

export const updateGuardianStudentSchema = validateWithId('guardianStudentId', updateGuardianStudentDataSchema)

export type UpdateGuardianStudentInput = v.InferInput<typeof updateGuardianStudentSchema>
export type UpdateGuardianStudentOutput = v.InferOutput<typeof updateGuardianStudentSchema>

export const deleteGuardianStudentSchema = v.object({ guardianStudentId: id })
export type DeleteGuardianStudentInput = v.InferInput<typeof deleteGuardianStudentSchema>

export const guardianStudentsFilterSchema = v.optional(id)
