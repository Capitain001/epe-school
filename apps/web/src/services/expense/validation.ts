import * as v from 'valibot'
import { validateWithId } from '@/utils/server/validation'
import {
  EXPENSE_LIMITS,
  EXPENSE_PAYMENT_METHODS,
  EXPENSE_STATUSES,
} from './constants'
import type { CreateExpenseData, MarkExpensePaidData, RejectExpenseData } from './types'

const id = v.pipe(v.string(), v.uuid('Identifiant invalide'))

const optionalDate = v.optional(
  v.pipe(
    v.union([v.date(), v.string()]),
    v.transform((raw) => (raw instanceof Date ? raw : new Date(raw))),
    v.check((d) => !Number.isNaN(d.getTime()), 'Date invalide'),
  ),
)

export const createExpenseSchema = v.object({
  categoryId: id,
  amount: v.pipe(v.number(), v.gtValue(0, 'Le montant doit être strictement positif')),
  description: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, 'Description requise'),
    v.maxLength(EXPENSE_LIMITS.MAX_DESCRIPTION_LENGTH),
  ),
  date: optionalDate,
} satisfies Record<keyof CreateExpenseData, unknown>)

export type CreateExpenseInput = v.InferInput<typeof createExpenseSchema>
export type CreateExpenseOutput = v.InferOutput<typeof createExpenseSchema>

export const approveExpenseSchema = v.object({ expenseId: id })
export type ApproveExpenseInput = v.InferInput<typeof approveExpenseSchema>

export const rejectExpenseDataSchema = v.object({
  reason: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, 'Un motif de rejet est obligatoire'),
    v.maxLength(EXPENSE_LIMITS.MAX_REASON_LENGTH),
  ),
} satisfies Record<keyof RejectExpenseData, unknown>)

export const rejectExpenseSchema = validateWithId('expenseId', rejectExpenseDataSchema)
export type RejectExpenseInput = v.InferInput<typeof rejectExpenseSchema>
export type RejectExpenseOutput = v.InferOutput<typeof rejectExpenseSchema>

export const markExpensePaidDataSchema = v.object({
  paymentMethod: v.optional(v.picklist(EXPENSE_PAYMENT_METHODS, 'Mode de règlement invalide')),
  paidAt: optionalDate,
  notes: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(EXPENSE_LIMITS.MAX_REASON_LENGTH))),
} satisfies Record<keyof MarkExpensePaidData, unknown>)

export const markExpensePaidSchema = validateWithId('expenseId', markExpensePaidDataSchema)
export type MarkExpensePaidInput = v.InferInput<typeof markExpensePaidSchema>
export type MarkExpensePaidOutput = v.InferOutput<typeof markExpensePaidSchema>

export const removeExpenseSchema = v.object({ expenseId: id })
export type RemoveExpenseInput = v.InferInput<typeof removeExpenseSchema>

export const listExpensesSchema = v.optional(
  v.object({
    status: v.optional(v.picklist(EXPENSE_STATUSES, 'Statut invalide')),
    categoryId: v.optional(id),
    from: optionalDate,
    to: optionalDate,
    limit: v.optional(
      v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(EXPENSE_LIMITS.MAX_LIST_LIMIT)),
    ),
  }),
)

export type ListExpensesInput = v.InferInput<typeof listExpensesSchema>

export const treasurySummarySchema = v.object({
  from: v.pipe(
    v.union([v.date(), v.string()]),
    v.transform((raw) => (raw instanceof Date ? raw : new Date(raw))),
    v.check((d) => !Number.isNaN(d.getTime()), 'Date de début invalide'),
  ),
  to: v.pipe(
    v.union([v.date(), v.string()]),
    v.transform((raw) => (raw instanceof Date ? raw : new Date(raw))),
    v.check((d) => !Number.isNaN(d.getTime()), 'Date de fin invalide'),
  ),
})

export type TreasurySummaryInput = v.InferInput<typeof treasurySummarySchema>
export type TreasurySummaryOutput = v.InferOutput<typeof treasurySummarySchema>
