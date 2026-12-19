import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const categorySelect = {
  id: true,
  name: true,
  description: true,
  createdAt: true,
  _count: {
    select: {
      expenses: { where: { deletedAt: null } },
    },
  },
} as const

export async function getExpenseCategories(schoolId: string) {
  'use cache'
  cacheTag(CACHE.EXPENSE_CATEGORY(schoolId))
  cacheLife(CACHE.EXPENSE_CATEGORY.life)

  return prisma.expenseCategory.findMany({
    where: { schoolId, deletedAt: null },
    select: categorySelect,
    orderBy: [{ name: 'asc' }],
  })
}

export async function findActiveExpenseCategory(expenseCategoryId: string, schoolId: string) {
  return prisma.expenseCategory.findFirst({
    where: { id: expenseCategoryId, schoolId, deletedAt: null },
    select: { id: true, name: true },
  })
}
