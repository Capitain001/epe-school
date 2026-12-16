import { prisma } from '@/lib/prisma'

// Par token (secret) : l'appelant ne connaît pas encore l'école.
export async function getPendingInvitationByToken(token: string) {
  return prisma.invitation.findFirst({
    where: { token, usedAt: null, expiresAt: { gt: new Date() } },
    select: { email: true, role: true, schoolId: true, userId: true, expiresAt: true },
  })
}
