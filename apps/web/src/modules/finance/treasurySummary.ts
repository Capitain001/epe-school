import 'server-only'
import { ERROR_CODES } from '@/config'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { computeTreasurySummary } from './treasuryPolicy'

export * from './treasuryPolicy'

/**
 * Synthèse de trésorerie sur l'intervalle `[from, to)` pour l'école donnée.
 * Les bornes `[from, to)` sont transmises en instants UTC (converties côté appelant
 * à partir du fuseau de l'école).
 */
export async function getTreasurySummary(schoolId: string, from: Date, to: Date) {
  if (from >= to) {
    throw new AppError({
      message: 'La date de début doit être antérieure à la date de fin.',
      code: ERROR_CODES.BAD_REQUEST,
    })
  }

  const [school, payments, expenses] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: { timezone: true, currency: true },
    }),
    prisma.payment.findMany({
      where: {
        schoolId,
        canceledAt: null,
        paidAt: { gte: from, lt: to },
      },
      select: { amount: true, method: true, canceledAt: true },
    }),
    prisma.expense.findMany({
      where: {
        schoolId,
        deletedAt: null,
        date: { gte: from, lt: to },
      },
      select: {
        amount: true,
        status: true,
        categoryId: true,
        category: { select: { name: true } },
      },
    }),
  ])

  const summary = computeTreasurySummary(
    payments.map((p) => ({
      amount: Number(p.amount),
      method: p.method,
      isCanceled: p.canceledAt !== null,
    })),
    expenses.map((e) => ({
      amount: Number(e.amount),
      status: e.status,
      categoryId: e.categoryId,
      categoryName: e.category.name,
    })),
  )

  return {
    from,
    to,
    timezone: school?.timezone ?? 'Africa/Lome',
    currency: school?.currency ?? 'XOF',
    ...summary,
  }
}
