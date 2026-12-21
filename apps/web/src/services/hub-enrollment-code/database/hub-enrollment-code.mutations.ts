import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

export async function createHubEnrollmentCode(data: {
  schoolId: string
  codeHash: string
  createdById: string
  expiresAt: Date
}) {
  return prisma.hubEnrollmentCode.create({
    data,
    select: { id: true, schoolId: true, expiresAt: true },
  })
}

/** Consomme un code jetable de façon conditionnelle (anti-course : `usedAt IS NULL`). */
export async function consumeHubEnrollmentCodeInTx(tx: Prisma.TransactionClient, id: string, now: Date) {
  const result = await tx.hubEnrollmentCode.updateMany({
    where: { id, usedAt: null, expiresAt: { gte: now } },
    data: { usedAt: now },
  })
  return result.count === 1
}
