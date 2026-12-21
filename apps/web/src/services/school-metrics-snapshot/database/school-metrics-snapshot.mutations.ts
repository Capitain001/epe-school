import type { Prisma } from '@/generated/prisma/client'

export async function upsertSchoolMetricsSnapshotInTx(
  tx: Prisma.TransactionClient,
  data: {
    schoolId: string
    hubId: string
    activeEnrollments: number
    totalReceiptsCents: bigint
    totalUnpaidCents: bigint
    computedAt: Date
  },
) {
  return tx.schoolMetricsSnapshot.upsert({
    where: { schoolId: data.schoolId },
    create: data,
    update: {
      hubId: data.hubId,
      activeEnrollments: data.activeEnrollments,
      totalReceiptsCents: data.totalReceiptsCents,
      totalUnpaidCents: data.totalUnpaidCents,
      computedAt: data.computedAt,
    },
    select: { schoolId: true, computedAt: true },
  })
}
