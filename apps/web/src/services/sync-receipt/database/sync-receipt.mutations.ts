import type { Prisma, SyncOutcome } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

type SyncReceiptInput = {
  schoolId: string
  deviceId: string
  clientMutationId: string
  resource: string
  outcome: SyncOutcome
}

/** Enregistrement idempotent d'un reçu de synchro dans une transaction existante. */
export async function recordSyncReceiptInTx(tx: Prisma.TransactionClient, data: SyncReceiptInput) {
  return tx.syncReceipt.upsert({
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

/** Enregistrement idempotent d'un reçu de synchro (rejeu silencieux sur clé unique). */
export async function recordSyncReceipt(data: SyncReceiptInput) {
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
