// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types expense-category
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createExpenseCategory, updateExpenseCategory, removeExpenseCategory, getExpenseCategories, findActiveExpenseCategory } from './database'

export type CreateExpenseCategoryDto = Awaited<ReturnType<typeof createExpenseCategory>>
export type UpdateExpenseCategoryDto = Awaited<ReturnType<typeof updateExpenseCategory>>
export type RemoveExpenseCategoryDto = Awaited<ReturnType<typeof removeExpenseCategory>>
export type GetExpenseCategoriesDto = Awaited<ReturnType<typeof getExpenseCategories>>
export type FindActiveExpenseCategoryDto = Awaited<ReturnType<typeof findActiveExpenseCategory>>
