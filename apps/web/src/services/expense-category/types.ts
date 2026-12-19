import type { ExpenseCategory } from '@/generated/prisma/client'

export type ExpenseCategoryRecord = ExpenseCategory

export type CreateExpenseCategoryData = {
  name: string
  description?: string
}

export type UpdateExpenseCategoryData = {
  name?: string
  description?: string | null
}

export * from './generated.types'
