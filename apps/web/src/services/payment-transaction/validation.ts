import * as v from 'valibot'
import type { Prisma } from '@/generated/prisma/client'
import { paymentAllocationLineSchema } from '@/services/payment/validation'
import { validateWithId } from '@/utils/server/validation'
import { PAYMENT_TX_STATUSES } from './constants'
import type { ReconcilePaymentTransactionData, RecordPaymentTransactionData } from './types'

const jsonValue = v.custom<Prisma.InputJsonValue>(() => true)
const optionalDate = v.optional(
  v.union([
    v.date(),
    v.pipe(v.string(), v.isoDate('Date invalide (AAAA-MM-JJ)'), v.transform((s) => new Date(`${s}T00:00:00.000Z`))),
  ]),
)

export const recordPaymentTransactionSchema = v.object({
  provider: v.pipe(v.string(), v.trim(), v.toUpperCase(), v.minLength(2, 'Opérateur requis'), v.maxLength(40)),
  providerRef: v.pipe(v.string(), v.trim(), v.minLength(2, 'Référence opérateur requise'), v.maxLength(120)),
  amount: v.pipe(v.number(), v.minValue(0.01, 'Montant positif requis')),
  payerPhone: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(40)))),
  receivedAt: optionalDate,
  rawPayload: v.optional(jsonValue),
} satisfies Record<keyof RecordPaymentTransactionData, unknown>)

export type RecordPaymentTransactionInput = v.InferInput<typeof recordPaymentTransactionSchema>
export type RecordPaymentTransactionOutput = v.InferOutput<typeof recordPaymentTransactionSchema>

export const reconcilePaymentTransactionDataSchema = v.object({
  allocations: v.pipe(
    v.array(paymentAllocationLineSchema),
    v.minLength(1, 'Au moins une imputation est requise'),
  ),
} satisfies Record<keyof ReconcilePaymentTransactionData, unknown>)

export type ReconcilePaymentTransactionDataInput = v.InferInput<typeof reconcilePaymentTransactionDataSchema>
export type ReconcilePaymentTransactionDataOutput = v.InferOutput<typeof reconcilePaymentTransactionDataSchema>

export const reconcilePaymentTransactionSchema = validateWithId(
  'transactionId',
  reconcilePaymentTransactionDataSchema,
)

export type ReconcilePaymentTransactionInput = v.InferInput<typeof reconcilePaymentTransactionSchema>
export type ReconcilePaymentTransactionOutput = v.InferOutput<typeof reconcilePaymentTransactionSchema>

export const paymentTransactionsFilterSchema = v.optional(
  v.picklist(PAYMENT_TX_STATUSES, 'Statut invalide'),
)
