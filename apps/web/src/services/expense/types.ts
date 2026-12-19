import type { Expense } from '@/generated/prisma/client'
import type { ExpensePaymentMethodValue } from './constants'

export type ExpenseRecord = Expense

export type CreateExpenseData = {
  categoryId: string
  amount: number
  description: string
  date?: Date
}

export type RejectExpenseData = {
  reason: string
}

export type MarkExpensePaidData = {
  paymentMethod?: ExpensePaymentMethodValue
  paidAt?: Date
  notes?: string
}

export * from './generated.types'
