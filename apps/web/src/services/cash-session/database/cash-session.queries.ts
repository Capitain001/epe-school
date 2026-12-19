import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'
import { CASH_SESSION_LIMITS } from '../constants'

const cashSessionSelect = {
  id: true,
  cashierId: true,
  openedAt: true,
  closedAt: true,
  initialBalance: true,
  finalTheoreticalBalance: true,
  finalActualBalance: true,
  difference: true,
  notes: true,
  createdAt: true,
  cashier: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
    },
  },
  _count: {
    select: { payments: true },
  },
} as const

function serializeCashSession<
  T extends {
    initialBalance: unknown
    finalTheoreticalBalance: unknown
    finalActualBalance: unknown
    difference: unknown
  },
>(row: T) {
  return {
    ...row,
    initialBalance: Number(row.initialBalance),
    finalTheoreticalBalance:
      row.finalTheoreticalBalance === null ? null : Number(row.finalTheoreticalBalance),
    finalActualBalance: row.finalActualBalance === null ? null : Number(row.finalActualBalance),
    difference: row.difference === null ? null : Number(row.difference),
  }
}

export async function getCashSessions(
  schoolId: string,
  filters?: { cashierId?: string; onlyOpen?: boolean; limit?: number },
) {
  'use cache'
  cacheTag(CACHE.CASH_SESSION(schoolId))
  cacheLife(CACHE.CASH_SESSION.life)

  const rows = await prisma.cashSession.findMany({
    where: {
      schoolId,
      ...(filters?.cashierId ? { cashierId: filters.cashierId } : {}),
      ...(filters?.onlyOpen ? { closedAt: null } : {}),
    },
    select: cashSessionSelect,
    orderBy: [{ openedAt: 'desc' }],
    take: filters?.limit ?? CASH_SESSION_LIMITS.DEFAULT_LIST_LIMIT,
  })
  return rows.map(serializeCashSession)
}

export async function findOpenCashSessionForCashier(schoolId: string, cashierId: string) {
  const row = await prisma.cashSession.findFirst({
    where: { schoolId, cashierId, closedAt: null },
    select: cashSessionSelect,
    orderBy: [{ openedAt: 'desc' }],
  })
  if (!row) return null

  const cashPayments = await prisma.payment.findMany({
    where: { schoolId, cashSessionId: row.id, method: 'CASH', canceledAt: null },
    select: { amount: true },
  })
  const cashReceiptsCents = cashPayments.reduce((acc, p) => acc + Math.round(Number(p.amount) * 100), 0)
  const cashReceiptsTotal = Math.round(cashReceiptsCents) / 100
  const serialized = serializeCashSession(row)
  return {
    ...serialized,
    cashReceiptsTotal,
    cashPaymentsCount: cashPayments.length,
    currentTheoreticalBalance:
      Math.round((Math.round(serialized.initialBalance * 100) + cashReceiptsCents)) / 100,
  }
}

export async function findOpenCashSessionById(cashSessionId: string, schoolId: string) {
  return prisma.cashSession.findFirst({
    where: { id: cashSessionId, schoolId, closedAt: null },
    select: { id: true, cashierId: true },
  })
}
