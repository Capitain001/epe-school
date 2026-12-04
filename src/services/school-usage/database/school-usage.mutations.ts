import type { Prisma } from '@/generated/prisma/client'

export async function createSchoolUsage(tx: Prisma.TransactionClient, schoolId: string) {
  await tx.schoolUsage.create({ data: { schoolId, currentUsers: 1 }, select: { id: true } })
}
