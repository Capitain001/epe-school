import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { PaymentTxStatus, Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

const txSelect = {
  id: true,
  provider: true,
  providerRef: true,
  amount: true,
  payerPhone: true,
  status: true,
  receivedAt: true,
  matchedPaymentId: true,
  createdAt: true,
  payment: { select: { id: true, receiptNumber: true } },
} as const

export async function getPaymentTransactions(schoolId: string, status?: PaymentTxStatus) {
  'use cache'
  cacheTag(CACHE.PAYMENT_TRANSACTION(schoolId))
  cacheLife(CACHE.PAYMENT_TRANSACTION.life)

  const rows = await prisma.paymentTransaction.findMany({
    where: { schoolId, ...(status ? { status } : {}) },
    select: txSelect,
    orderBy: [{ receivedAt: 'desc' }],
  })
  return rows.map((r) => ({ ...r, amount: Number(r.amount) }))
}

export async function findPaymentTransactionForReconcile(
  client: Prisma.TransactionClient | typeof prisma,
  transactionId: string,
  schoolId: string,
) {
  const row = await client.paymentTransaction.findFirst({
    where: { id: transactionId, schoolId },
    select: { id: true, provider: true, providerRef: true, amount: true, status: true, receivedAt: true },
  })
  return row ? { ...row, amount: Number(row.amount) } : null
}
