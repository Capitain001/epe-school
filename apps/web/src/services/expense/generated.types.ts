// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types expense
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createExpense, approveExpense, rejectExpense, markExpensePaid, removeExpense, getExpenses } from './database'

export type CreateExpenseDto = Awaited<ReturnType<typeof createExpense>>
export type ApproveExpenseDto = Awaited<ReturnType<typeof approveExpense>>
export type RejectExpenseDto = Awaited<ReturnType<typeof rejectExpense>>
export type MarkExpensePaidDto = Awaited<ReturnType<typeof markExpensePaid>>
export type RemoveExpenseDto = Awaited<ReturnType<typeof removeExpense>>
export type GetExpensesDto = Awaited<ReturnType<typeof getExpenses>>
