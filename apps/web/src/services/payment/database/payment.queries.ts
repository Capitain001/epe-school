import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const paymentSelect = {
  id: true,
  amount: true,
  method: true,
  reference: true,
  receiptNumber: true,
  paidAt: true,
  canceledAt: true,
  cancelReason: true,
  createdAt: true,
  recordedBy: { select: { id: true, firstName: true, lastName: true } },
  allocations: {
    select: {
      id: true,
      studentFeeId: true,
      installmentId: true,
      amount: true,
      studentFee: {
        select: {
          feeStructure: { select: { name: true } },
          enrollment: {
            select: {
              student: { select: { matricule: true, user: { select: { firstName: true, lastName: true } } } },
            },
          },
        },
      },
    },
  },
} as const

export async function getPayments(schoolId: string) {
  'use cache'
  cacheTag(CACHE.PAYMENT(schoolId))
  cacheLife(CACHE.PAYMENT.life)

  const rows = await prisma.payment.findMany({
    where: { schoolId },
    select: paymentSelect,
    orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }],
  })

  return rows.map((row) => ({
    ...row,
    amount: Number(row.amount),
    allocations: row.allocations.map((a) => ({ ...a, amount: Number(a.amount) })),
  }))
}

/** Dernier numéro de reçu de l'année pour générer la séquence suivante. Non caché. */
export async function getLastReceiptNumber(schoolId: string, prefix: string) {
  const last = await prisma.payment.findFirst({
    where: { schoolId, receiptNumber: { startsWith: prefix } },
    select: { receiptNumber: true },
    orderBy: { receiptNumber: 'desc' },
  })
  return last?.receiptNumber ?? null
}

/** Rattachement d'une pièce jointe (T2a) : l'objet existe-t-il dans l'école ? Non caché : sert à écrire. */
export async function findPaymentForDocument(id: string, schoolId: string) {
  return prisma.payment.findFirst({
    where: { id, schoolId },
    select: { id: true },
  })
}
