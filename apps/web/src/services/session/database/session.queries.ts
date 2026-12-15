import { prisma } from '@/lib/prisma'

/** Date d'expiration des sessions d'authentification encore présentes (absente = terminée). */
export async function getAuthSessionExpiries(ids: string[]) {
  if (ids.length === 0) return new Map<string, Date>()
  const rows = await prisma.session.findMany({ where: { id: { in: ids } }, select: { id: true, expiresAt: true } })
  return new Map(rows.map((row) => [row.id, row.expiresAt]))
}

/** Sessions ouvertes (non expirées) par utilisateur sur cette école. */
export async function countOpenAuthSessionsByUser(userIds: string[], schoolId: string) {
  if (userIds.length === 0) return new Map<string, number>()
  const rows = await prisma.session.groupBy({
    by: ['userId'],
    where: { userId: { in: userIds }, activeSchoolId: schoolId, expiresAt: { gt: new Date() } },
    _count: { _all: true },
  })
  return new Map(rows.map((row) => [row.userId, row._count._all]))
}

export async function findAuthSessionIdsOfUserInSchool(userId: string, schoolId: string) {
  const rows = await prisma.session.findMany({ where: { userId, activeSchoolId: schoolId }, select: { id: true } })
  return rows.map((row) => row.id)
}

/** Toutes les sessions d'un utilisateur sauf une (utile après un changement de mot de passe). */
export async function findOtherAuthSessionIds(userId: string, exceptSessionId: string) {
  const rows = await prisma.session.findMany({ where: { userId, id: { not: exceptSessionId } }, select: { id: true } })
  return rows.map((row) => row.id)
}
