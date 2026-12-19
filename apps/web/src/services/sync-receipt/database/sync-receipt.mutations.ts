import type { SyncOutcome } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

/** Enregistrement idempotent d'un reçu de synchro (rejeu silencieux sur clé unique). */
export async function recordSyncReceipt(data: {
  schoolId: string
  deviceId: string
  clientMutationId: string
  resource: string
  outcome: SyncOutcome
}) {
  return prisma.syncReceipt.upsert({
    where: {
      schoolId_deviceId_clientMutationId: {
        schoolId: data.schoolId,
        deviceId: data.deviceId,
        clientMutationId: data.clientMutationId,
      },
    },
    create: data,
    update: {},
    select: { id: true, outcome: true },
  })
}

/** Purge R4 : supprime les `SyncReceipt` antérieurs à `cutoffDate`. */
export async function purgeOldSyncReceipts(cutoffDate: Date) {
  const result = await prisma.syncReceipt.deleteMany({
    where: { appliedAt: { lt: cutoffDate } },
  })
  return result.count
}
