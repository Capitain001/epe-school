import type { Prisma } from '@/generated/prisma/client'
import { tryConstraint } from '@/utils/server/prisma'

/** Création transactionnelle (orchestrée par `modules/guardian` ou `modules/import`). */
export async function createGuardianRecord(
  tx: Prisma.TransactionClient,
  data: { userId: string; occupation?: string | null },
) {
  return tryConstraint(
    tx.guardian.create({
      data,
      select: { id: true, userId: true, occupation: true },
    }),
  )
}

/** Mise à jour transactionnelle (orchestrée par `modules/guardian`). */
export async function updateGuardianRecord(
  tx: Prisma.TransactionClient,
  guardianId: string,
  data: { occupation?: string | null },
) {
  return tryConstraint(
    tx.guardian.update({
      where: { id: guardianId },
      data,
      select: { id: true, userId: true, occupation: true },
    }),
  )
}
