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

/** Lecture non cachée complète d'un encaissement pour la génération du reçu PDF à la volée (T3 Lot 3). */
export async function findPaymentForReceipt(paymentId: string, schoolId: string) {
  const row = await prisma.payment.findFirst({
    where: { id: paymentId, schoolId },
    select: {
      id: true,
      receiptNumber: true,
      amount: true,
      method: true,
      reference: true,
      paidAt: true,
      canceledAt: true,
      cancelReason: true,
      recordedBy: { select: { firstName: true, lastName: true } },
      allocations: {
        select: {
          amount: true,
          studentFee: {
            select: {
              amountDue: true,
              discount: true,
              feeStructure: { select: { name: true } },
              enrollment: {
                select: {
                  classroom: { select: { name: true } },
                  student: {
                    select: {
                      matricule: true,
                      user: { select: { firstName: true, lastName: true } },
                    },
                  },
                },
              },
              allocations: {
                where: { payment: { canceledAt: null } },
                select: { amount: true },
              },
            },
          },
        },
      },
    },
  })
  if (!row) return null

  return {
    id: row.id,
    receiptNumber: row.receiptNumber,
    amount: Number(row.amount),
    method: row.method,
    reference: row.reference,
    paidAt: row.paidAt,
    canceledAt: row.canceledAt,
    cancelReason: row.cancelReason,
    cashierName: row.recordedBy ? `${row.recordedBy.firstName} ${row.recordedBy.lastName}`.trim() : null,
    lines: row.allocations.map((alloc) => {
      const fee = alloc.studentFee
      const netDue = Math.max(0, Number(fee.amountDue) - Number(fee.discount))
      const totalPaid = fee.allocations.reduce((sum, a) => sum + Number(a.amount), 0)
      const remainingBalance = Math.max(0, Math.round((netDue - totalPaid) * 100) / 100)
      const studentUser = fee.enrollment.student.user
      return {
        feeLabel: fee.feeStructure.name,
        studentName: `${studentUser.lastName.toUpperCase()} ${studentUser.firstName}`.trim(),
        matricule: fee.enrollment.student.matricule,
        classroomName: fee.enrollment.classroom.name,
        amount: Number(alloc.amount),
        remainingBalance,
      }
    }),
  }
}
