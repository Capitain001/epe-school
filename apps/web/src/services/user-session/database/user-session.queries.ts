import { prisma } from '@/lib/prisma'

// Visible par l'école : connexions faites sur elle, ou pas encore rattachées à une école pour un de ses membres.
const inSchool = (schoolId: string) => ({
  OR: [{ schoolId }, { schoolId: null, user: { schools: { some: { schoolId } } } }],
})

export async function getSchoolUserSessions(schoolId: string, limit: number) {
  const rows = await prisma.userSession.findMany({
    where: inSchool(schoolId),
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      userId: true,
      ipAddress: true,
      userAgent: true,
      authSessionId: true,
      createdAt: true,
      lastActivityAt: true,
      revokedAt: true,
      revokedReason: true,
      user: {
        select: {
          firstName: true,
          lastName: true,
          authUser: { select: { email: true } },
          schools: { where: { schoolId }, select: { role: true, status: true } },
        },
      },
      device: {
        select: {
          id: true,
          label: true,
          deviceType: true,
          os: true,
          browser: true,
          firstSeenAt: true,
          lastSeenAt: true,
          lastIpAddress: true,
          revokedAt: true,
        },
      },
    },
  })
  // L'historique survit à la révocation du compte : l'email est alors inconnu.
  return rows.map(({ user: { authUser, ...person }, ...row }) => ({
    ...row,
    user: { ...person, email: authUser?.email ?? null },
  }))
}

/** Première connexion de chaque utilisateur, toutes écoles confondues. */
export async function getFirstLoginTimes(userIds: string[]) {
  if (userIds.length === 0) return new Map<string, Date>()
  const rows = await prisma.userSession.groupBy({
    by: ['userId'],
    where: { userId: { in: userIds } },
    _min: { createdAt: true },
  })
  return new Map(rows.flatMap((row) => (row._min.createdAt ? [[row.userId, row._min.createdAt] as const] : [])))
}

/** Première connexion sur chaque appareil (clé : id de l'appareil). */
export async function getFirstLoginTimesByDevice(deviceRowIds: string[]) {
  if (deviceRowIds.length === 0) return new Map<string, Date>()
  const rows = await prisma.userSession.groupBy({
    by: ['deviceId'],
    where: { deviceId: { in: deviceRowIds } },
    _min: { createdAt: true },
  })
  return new Map(rows.flatMap((row) => (row._min.createdAt ? [[row.deviceId, row._min.createdAt] as const] : [])))
}

export async function getLoginStatsByUser(userIds: string[], schoolId: string) {
  if (userIds.length === 0) return new Map<string, { first: Date | null; last: Date | null; count: number }>()
  const rows = await prisma.userSession.groupBy({
    by: ['userId'],
    where: { userId: { in: userIds }, ...inSchool(schoolId) },
    _min: { createdAt: true },
    _max: { createdAt: true },
    _count: { _all: true },
  })
  return new Map(rows.map((row) => [row.userId, { first: row._min.createdAt, last: row._max.createdAt, count: row._count._all }]))
}

export async function findUserSessionInSchool(id: string, schoolId: string) {
  return prisma.userSession.findFirst({
    where: { id, ...inSchool(schoolId) },
    select: { id: true, userId: true, authSessionId: true, revokedAt: true },
  })
}

export async function getOpenAuthSessionIdsOfDevice(deviceRowId: string) {
  const rows = await prisma.userSession.findMany({
    where: { deviceId: deviceRowId, revokedAt: null, authSessionId: { not: null } },
    select: { authSessionId: true },
  })
  return rows.flatMap((row) => (row.authSessionId ? [row.authSessionId] : []))
}
