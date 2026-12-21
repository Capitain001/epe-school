import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { tryConstraint } from '@/utils/server/prisma'

export type SchoolGuardianContactRow = {
  userId: string
  phone: string
  firstName: string
  lastName: string
  guardianId: string
}

/**
 * Lit les contacts téléphoniques des tuteurs connus dans l'école (non caché : sert à l'import).
 * Accepte `prisma` ou un client transactionnel `tx` (PGlite = une seule connexion).
 */
export async function findSchoolGuardianContacts(
  client: Prisma.TransactionClient | typeof prisma,
  schoolId: string,
): Promise<SchoolGuardianContactRow[]> {
  const rows = await client.contact.findMany({
    where: {
      schoolId,
      phone: { not: null },
      user: { deletedAt: null, guardian: { isNot: null } },
    },
    select: {
      userId: true,
      phone: true,
      user: {
        select: {
          firstName: true,
          lastName: true,
          guardian: { select: { id: true } },
        },
      },
    },
  })

  const result: SchoolGuardianContactRow[] = []
  for (const row of rows) {
    if (!row.phone || !row.user.guardian) continue
    result.push({
      userId: row.userId,
      phone: row.phone,
      firstName: row.user.firstName ?? '',
      lastName: row.user.lastName ?? '',
      guardianId: row.user.guardian.id,
    })
  }
  return result
}

/** Crée ou met à jour la fiche contact d'une personne dans une école (transactionnel). */
export async function upsertContactInTx(
  tx: Prisma.TransactionClient,
  data: { schoolId: string; userId: string; phone?: string | null; email?: string | null; address?: string | null },
) {
  return tryConstraint(
    tx.contact.upsert({
      where: { userId_schoolId: { userId: data.userId, schoolId: data.schoolId } },
      create: {
        schoolId: data.schoolId,
        userId: data.userId,
        phone: data.phone ?? null,
        email: data.email ?? null,
        address: data.address ?? null,
      },
      update: {
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
      },
      select: { id: true, userId: true, phone: true },
    }),
  )
}
