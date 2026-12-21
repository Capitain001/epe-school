import 'server-only'
import { prisma } from '@/lib/prisma'
import { computeSchoolMetricsSnapshot, type SchoolMetricsSnapshotPayload } from './schoolMetricsPolicy'

/**
 * Collecte sur le hub les données nécessaires au calcul de l'agrégat finance par école
 * (`SchoolMetricsSnapshot`, T1d-suite Q2 / D20) sans exposer les lignes financières au cloud.
 */
export async function collectSchoolMetricsSnapshot(
  schoolId: string,
  now: Date = new Date(),
): Promise<SchoolMetricsSnapshotPayload> {
  const [activeEnrollments, payments, studentFees, allocations] = await Promise.all([
    prisma.enrollment.count({
      where: { schoolId, status: 'ACTIVE', deletedAt: null },
    }),
    prisma.payment.findMany({
      where: { schoolId },
      select: { amount: true, canceledAt: true },
    }),
    prisma.studentFee.findMany({
      where: { schoolId },
      select: { id: true, amountDue: true, discount: true },
    }),
    prisma.paymentAllocation.findMany({
      where: { schoolId },
      select: {
        studentFeeId: true,
        amount: true,
        payment: { select: { canceledAt: true } },
      },
    }),
  ])

  return computeSchoolMetricsSnapshot({
    activeEnrollments,
    payments: payments.map((p) => ({ amount: p.amount.toString(), canceledAt: p.canceledAt })),
    studentFees: studentFees.map((f) => ({
      id: f.id,
      amountDue: f.amountDue.toString(),
      discount: f.discount.toString(),
    })),
    allocations: allocations.map((a) => ({
      studentFeeId: a.studentFeeId,
      amount: a.amount.toString(),
      paymentCanceledAt: a.payment.canceledAt,
    })),
    computedAt: now,
  })
}
