import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/generated/prisma/client'

/** Prénom et nom d'une personne (non caché). Prend le client de la transaction en cours si besoin. */
export async function findPersonNames(client: Prisma.TransactionClient | typeof prisma, userId: string) {
  return client.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { firstName: true, lastName: true },
  })
}
