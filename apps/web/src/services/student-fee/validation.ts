import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { ApplyStudentFeeDiscountData, CreateStudentFeeData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const createStudentFeeSchema = v.object({
  enrollmentId: id,
  feeStructureId: id,
  amountDue: v.optional(v.pipe(v.number(), v.minValue(0.01, 'Montant invalide'))),
} satisfies Record<keyof CreateStudentFeeData, unknown>)

export type CreateStudentFeeInput = v.InferInput<typeof createStudentFeeSchema>
export type CreateStudentFeeOutput = v.InferOutput<typeof createStudentFeeSchema>

export const applyStudentFeeDiscountDataSchema = v.object({
  discountPolicyId: v.optional(v.nullable(id)),
  discount: v.optional(v.pipe(v.number(), v.minValue(0, 'Remise invalide'))),
  discountReason: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(300)))),
} satisfies Record<keyof ApplyStudentFeeDiscountData, unknown>)

export type ApplyStudentFeeDiscountDataInput = v.InferInput<typeof applyStudentFeeDiscountDataSchema>
export type ApplyStudentFeeDiscountDataOutput = v.InferOutput<typeof applyStudentFeeDiscountDataSchema>

export const applyStudentFeeDiscountSchema = validateWithId('studentFeeId', applyStudentFeeDiscountDataSchema)

export type ApplyStudentFeeDiscountInput = v.InferInput<typeof applyStudentFeeDiscountSchema>
export type ApplyStudentFeeDiscountOutput = v.InferOutput<typeof applyStudentFeeDiscountSchema>

export const studentFeesFilterSchema = v.optional(
  v.object({
    enrollmentId: v.optional(id),
    classroomId: v.optional(id),
  }),
)
export type StudentFeesFilterInput = v.InferInput<typeof studentFeesFilterSchema>
