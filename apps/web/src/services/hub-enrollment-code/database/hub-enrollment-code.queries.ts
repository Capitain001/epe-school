import { prisma } from '@/lib/prisma'

export async function findHubEnrollmentCodeByHash(codeHash: string) {
  return prisma.hubEnrollmentCode.findUnique({
    where: { codeHash },
    select: { id: true, schoolId: true, codeHash: true, expiresAt: true, usedAt: true },
  })
}
