import { prisma } from '@/lib/prisma'

export async function findSyncReceipt(schoolId: string, deviceId: string, clientMutationId: string) {
  return prisma.syncReceipt.findUnique({
    where: { schoolId_deviceId_clientMutationId: { schoolId, deviceId, clientMutationId } },
    select: { id: true, outcome: true, appliedAt: true },
  })
}
