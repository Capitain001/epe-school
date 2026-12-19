import { CACHE } from '@/cache/server/key'

export const EXPENSE_CATEGORY_GRAPH = {
  EXPENSE_CATEGORY_CREATED: (schoolId: string) => [CACHE.EXPENSE_CATEGORY(schoolId)],
  EXPENSE_CATEGORY_UPDATED: (schoolId: string, categoryId?: string) => [
    CACHE.EXPENSE_CATEGORY(schoolId),
    ...(categoryId ? [CACHE.EXPENSE_CATEGORY(schoolId, categoryId)] : []),
  ],
  EXPENSE_CATEGORY_REMOVED: (schoolId: string, categoryId?: string) => [
    CACHE.EXPENSE_CATEGORY(schoolId),
    ...(categoryId ? [CACHE.EXPENSE_CATEGORY(schoolId, categoryId)] : []),
  ],
}
