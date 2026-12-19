import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const installmentSelect = {
  id: true,
  studentFeeId: true,
  label: true,
  dueDate: true,
  amount: true,
  allocations: {
    where: { payment: { canceledAt: null } },
    select: { amount: true },
  },
} as const

export async function getFeeInstallments(schoolId: string, studentFeeId?: string) {
  'use cache'
  cacheTag(CACHE.FEE_INSTALLMENT(schoolId))
  cacheLife(CACHE.FEE_INSTALLMENT.life)

  const rows = await prisma.feeInstallment.findMany({
    where: { schoolId, ...(studentFeeId ? { studentFeeId } : {}) },
    select: installmentSelect,
    orderBy: [{ dueDate: 'asc' }],
  })

  return rows.map(({ allocations, ...row }) => {
    const amount = Number(row.amount)
    const paidAmount = Math.round(allocations.reduce((s, a) => s + Number(a.amount), 0) * 100) / 100
    const remaining = Math.round((amount - paidAmount) * 100) / 100
    return { ...row, amount, paidAmount, remaining }
  })
}

/** Échéances échues et non soldées (base des relances aux responsables financiers). */
export async function getOverdueInstallments(schoolId: string, asOfDate?: Date) {
  const cutoff = asOfDate ?? new Date()
  const rows = await prisma.feeInstallment.findMany({
    where: { schoolId, dueDate: { lt: cutoff } },
    select: {
      id: true,
      studentFeeId: true,
      label: true,
      dueDate: true,
      amount: true,
      allocations: {
        where: { payment: { canceledAt: null } },
        select: { amount: true },
      },
      studentFee: {
        select: {
          feeStructure: { select: { name: true } },
          enrollment: {
            select: {
              classroom: { select: { name: true } },
              student: {
                select: {
                  id: true,
                  matricule: true,
                  user: { select: { firstName: true, lastName: true } },
                  guardians: {
                    where: { isFinancialResponsible: true },
                    select: {
                      guardian: { select: { user: { select: { firstName: true, lastName: true } } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    orderBy: [{ dueDate: 'asc' }],
  })

  return rows
    .map(({ allocations, ...row }) => {
      const amount = Number(row.amount)
      const paidAmount = Math.round(allocations.reduce((s, a) => s + Number(a.amount), 0) * 100) / 100
      const remaining = Math.round((amount - paidAmount) * 100) / 100
      return { ...row, amount, paidAmount, remaining }
    })
    .filter((row) => row.remaining > 0)
}
