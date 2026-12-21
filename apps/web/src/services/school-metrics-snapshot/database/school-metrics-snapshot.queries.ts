import { prisma } from '@/lib/prisma'

export async function getSchoolMetricsSnapshots(schoolIds: string[]) {
  if (schoolIds.length === 0) return []
  return prisma.schoolMetricsSnapshot.findMany({
    where: { schoolId: { in: schoolIds } },
    select: {
      schoolId: true,
      hubId: true,
      activeEnrollments: true,
      totalReceiptsCents: true,
      totalUnpaidCents: true,
      computedAt: true,
      updatedAt: true,
    },
  })
}
