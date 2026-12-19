import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import { PAYMENT_METHODS } from './constants'
import type { CancelPaymentData, RecordPaymentData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const optionalDate = v.optional(
  v.union([
    v.date(),
    v.pipe(v.string(), v.isoDate('Date invalide (AAAA-MM-JJ)'), v.transform((s) => new Date(`${s}T00:00:00.000Z`))),
  ]),
)

export const paymentAllocationLineSchema = v.object({
  studentFeeId: id,
  installmentId: v.optional(v.nullable(id)),
  amount: v.pipe(v.number(), v.minValue(0.01, 'Montant d’imputation positif requis')),
})

export const recordPaymentSchema = v.object({
  amount: v.pipe(v.number(), v.minValue(0.01, 'Montant positif requis')),
  method: v.picklist(PAYMENT_METHODS, 'Mode de paiement invalide'),
  reference: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(120)))),
  paidAt: optionalDate,
  cashSessionId: v.optional(v.nullable(id)),
  allocations: v.pipe(
    v.array(paymentAllocationLineSchema),
    v.minLength(1, 'Au moins une imputation est requise'),
  ),
} satisfies Record<keyof RecordPaymentData, unknown>)

export type RecordPaymentInput = v.InferInput<typeof recordPaymentSchema>
export type RecordPaymentOutput = v.InferOutput<typeof recordPaymentSchema>

export const cancelPaymentDataSchema = v.object({
  cancelReason: v.pipe(v.string(), v.trim(), v.minLength(3, 'Motif d’annulation requis'), v.maxLength(500)),
} satisfies Record<keyof CancelPaymentData, unknown>)

export type CancelPaymentDataInput = v.InferInput<typeof cancelPaymentDataSchema>
export type CancelPaymentDataOutput = v.InferOutput<typeof cancelPaymentDataSchema>

export const cancelPaymentSchema = validateWithId('paymentId', cancelPaymentDataSchema)

export type CancelPaymentInput = v.InferInput<typeof cancelPaymentSchema>
export type CancelPaymentOutput = v.InferOutput<typeof cancelPaymentSchema>
