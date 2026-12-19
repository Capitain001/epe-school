import * as v from 'valibot'
import type { SetFeeInstallmentsData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))
const dateField = v.union([
  v.date(),
  v.pipe(v.string(), v.isoDate('Date invalide (AAAA-MM-JJ)'), v.transform((s) => new Date(`${s}T00:00:00.000Z`))),
])

const installmentItemSchema = v.object({
  label: v.pipe(v.string(), v.trim(), v.minLength(1, 'Libellé requis'), v.maxLength(80)),
  dueDate: dateField,
  amount: v.pipe(v.number(), v.minValue(0.01, 'Montant positif requis')),
})

export const setFeeInstallmentsSchema = v.object({
  studentFeeId: id,
  installments: v.pipe(v.array(installmentItemSchema), v.minLength(1, 'Au moins une échéance requise'), v.maxLength(24)),
} satisfies Record<keyof SetFeeInstallmentsData, unknown>)

export type SetFeeInstallmentsInput = v.InferInput<typeof setFeeInstallmentsSchema>
export type SetFeeInstallmentsOutput = v.InferOutput<typeof setFeeInstallmentsSchema>

export const feeInstallmentsFilterSchema = v.optional(id)
export const overdueDateFilterSchema = v.optional(dateField)
