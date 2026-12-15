import { prisma } from '@/lib/prisma'

export async function createUserSession(data: {
  userId: string
  deviceId: string
  ipAddress: string | null
  userAgent: string | null
  authSessionId: string
  expiresAt: Date | null
}) {
  return prisma.userSession.create({ data, select: { id: true } })
}

/** Rattache la connexion à l'école choisie (appelé quand l'utilisateur sélectionne son école). */
export async function attachUserSessionToSchool(authSessionId: string, userId: string, schoolId: string) {
  await prisma.userSession.updateMany({
    where: { authSessionId, userId },
    data: { schoolId, lastActivityAt: new Date() },
  })
}

/** Marque comme coupées par l'école les connexions dont la session d'authentification vient d'être supprimée. */
export async function markUserSessionsRevoked(authSessionIds: string[], reason: 'ADMIN_REVOKED' | 'PASSWORD_CHANGE') {
  if (authSessionIds.length === 0) return
  await prisma.userSession.updateMany({
    where: { authSessionId: { in: authSessionIds }, revokedAt: null },
    data: { status: 'REVOKED', revokedAt: new Date(), revokedReason: reason },
  })
}
