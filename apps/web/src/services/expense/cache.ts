import { CACHE } from '@/cache/server/key'

export const EXPENSE_GRAPH = {
  EXPENSE_CREATED: (schoolId: string) => [CACHE.EXPENSE(schoolId), CACHE.EXPENSE_CATEGORY(schoolId)],
  EXPENSE_UPDATED: (schoolId: string, expenseId?: string) => [
    CACHE.EXPENSE(schoolId),
    ...(expenseId ? [CACHE.EXPENSE(schoolId, expenseId)] : []),
  ],
  EXPENSE_REMOVED: (schoolId: string, expenseId?: string) => [
    CACHE.EXPENSE(schoolId),
    CACHE.EXPENSE_CATEGORY(schoolId),
    ...(expenseId ? [CACHE.EXPENSE(schoolId, expenseId)] : []),
  ],
}
