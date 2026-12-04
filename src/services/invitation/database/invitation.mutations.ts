import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/generated/prisma/client'

export async function createInvitation(data: Prisma.InvitationUncheckedCreateInput) {
  return prisma.invitation.create({ data, select: { id: true, token: true, expiresAt: true } })
}

/** Retourne false si déjà utilisée ou expirée : un lien ne sert qu'une fois. */
export async function consumeInvitation(tx: Prisma.TransactionClient, token: string) {
  const { count } = await tx.invitation.updateMany({
    where: { token, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  })
  return count === 1
}
