import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'
import { EXPENSE_LIMITS, type ExpenseStatusValue } from '../constants'

const expenseSelect = {
  id: true,
  categoryId: true,
  amount: true,
  description: true,
  date: true,
  status: true,
  recordedById: true,
  approvedById: true,
  createdAt: true,
  category: {
    select: { id: true, name: true },
  },
  recordedBy: {
    select: { id: true, firstName: true, lastName: true },
  },
  approvedBy: {
    select: { id: true, firstName: true, lastName: true },
  },
} as const

export async function getExpenses(
  schoolId: string,
  filters?: {
    status?: ExpenseStatusValue
    categoryId?: string
    from?: Date
    to?: Date
    limit?: number
  },
) {
  'use cache'
  cacheTag(CACHE.EXPENSE(schoolId))
  cacheLife(CACHE.EXPENSE.life)

  const rows = await prisma.expense.findMany({
    where: {
      schoolId,
      deletedAt: null,
      ...(filters?.status ? { status: filters.status } : {}),
      ...(filters?.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters?.from || filters?.to
        ? {
          date: {
            ...(filters?.from ? { gte: filters.from } : {}),
            ...(filters?.to ? { lt: filters.to } : {}),
          },
        }
        : {}),
    },
    select: expenseSelect,
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    take: filters?.limit ?? EXPENSE_LIMITS.DEFAULT_LIST_LIMIT,
  })
  return rows.map((r) => ({ ...r, amount: Number(r.amount) }))
}

/** Rattachement d'une pièce jointe (T2a) : l'objet existe-t-il dans l'école ? Non caché : sert à écrire. */
export async function findExpenseForDocument(id: string, schoolId: string) {
  return prisma.expense.findFirst({
    where: { id, schoolId, deletedAt: null },
    select: { id: true, status: true },
  })
}
