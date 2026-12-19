import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'
import { computeFeeBalance } from '../policy'

const studentFeeSelect = {
  id: true,
  enrollmentId: true,
  feeStructureId: true,
  amountDue: true,
  discount: true,
  discountPolicyId: true,
  discountReason: true,
  feeStructure: { select: { id: true, name: true } },
  discountPolicy: { select: { id: true, name: true, kind: true, value: true } },
  enrollment: {
    select: {
      id: true,
      classroom: { select: { id: true, name: true } },
      student: {
        select: {
          id: true,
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
} as const

export async function getStudentFees(
  schoolId: string,
  filter?: { enrollmentId?: string; classroomId?: string },
) {
  'use cache'
  cacheTag(CACHE.STUDENT_FEE(schoolId))
  cacheLife(CACHE.STUDENT_FEE.life)

  const rows = await prisma.studentFee.findMany({
    where: {
      schoolId,
      ...(filter?.enrollmentId ? { enrollmentId: filter.enrollmentId } : {}),
      ...(filter?.classroomId ? { enrollment: { classroomId: filter.classroomId } } : {}),
    },
    select: studentFeeSelect,
    orderBy: [{ createdAt: 'desc' }],
  })

  return rows.map(({ allocations, discountPolicy, ...row }) => {
    const amountDue = Number(row.amountDue)
    const discount = Number(row.discount)
    const paidAmount = Math.round(allocations.reduce((s, a) => s + Number(a.amount), 0) * 100) / 100
    const balance = computeFeeBalance(amountDue, discount, paidAmount)
    return {
      ...row,
      amountDue,
      discount,
      paidAmount,
      balance,
      discountPolicy: discountPolicy ? { ...discountPolicy, value: Number(discountPolicy.value) } : null,
    }
  })
}

export async function findStudentFeeNetDue(studentFeeId: string, schoolId: string) {
  const row = await prisma.studentFee.findFirst({
    where: { id: studentFeeId, schoolId },
    select: { id: true, amountDue: true, discount: true },
  })
  if (!row) return null
  const amountDue = Number(row.amountDue)
  const discount = Number(row.discount)
  return { id: row.id, amountDue, discount, netDue: Math.round((amountDue - discount) * 100) / 100 }
}
