import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import type { TransferPaymentAllocationData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const transferPaymentAllocationDataSchema = v.object({
  targetStudentFeeId: id,
  targetInstallmentId: v.optional(v.nullable(id)),
} satisfies Record<keyof TransferPaymentAllocationData, unknown>)

export type TransferPaymentAllocationDataInput = v.InferInput<typeof transferPaymentAllocationDataSchema>
export type TransferPaymentAllocationDataOutput = v.InferOutput<typeof transferPaymentAllocationDataSchema>

export const transferPaymentAllocationSchema = validateWithId(
  'allocationId',
  transferPaymentAllocationDataSchema,
)

export type TransferPaymentAllocationInput = v.InferInput<typeof transferPaymentAllocationSchema>
export type TransferPaymentAllocationOutput = v.InferOutput<typeof transferPaymentAllocationSchema>
