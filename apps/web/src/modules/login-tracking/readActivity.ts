import 'server-only'
import { getAuthSessionExpiries, countOpenAuthSessionsByUser } from '@/services/session/server'
import { getFirstLoginTimes, getFirstLoginTimesByDevice, getLoginStatsByUser, getSchoolUserSessions } from '@/services/user-session/server'
import { getSchoolMemberships } from '@/services/user-school/server'
import { classifyLogin, resolveSessionState } from '@/services/user-session/policy'

const iso = (date: Date | null) => (date ? date.toISOString() : null)

/** Connexions récentes de l'école, de la plus récente à la plus ancienne. */
export async function getRecentLogins(schoolId: string, limit = 100) {
  const rows = await getSchoolUserSessions(schoolId, limit)
  const [expiries, firstTimes, firstOnDevice] = await Promise.all([
    getAuthSessionExpiries(rows.flatMap((row) => (row.authSessionId ? [row.authSessionId] : []))),
    getFirstLoginTimes([...new Set(rows.map((row) => row.userId))]),
    getFirstLoginTimesByDevice([...new Set(rows.map((row) => row.device.id))]),
  ])
  const now = new Date()

  return rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    firstName: row.user.firstName,
    lastName: row.user.lastName,
    email: row.user.email,
    roles: row.user.schools.map((membership) => membership.role),
    kind: classifyLogin({
      isFirstLoginOfUser: firstTimes.get(row.userId)?.getTime() === row.createdAt.getTime(),
      isFirstOnDevice: firstOnDevice.get(row.device.id)?.getTime() === row.createdAt.getTime(),
    }),
    state: resolveSessionState({
      revokedAt: row.revokedAt,
      authSessionExpiresAt: row.authSessionId ? (expiries.get(row.authSessionId) ?? null) : null,
      now,
    }),
    createdAt: row.createdAt.toISOString(),
    lastActivityAt: row.lastActivityAt.toISOString(),
    revokedAt: iso(row.revokedAt),
    revokedReason: row.revokedReason,
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
    device: {
      id: row.device.id,
      label: row.device.label,
      type: row.device.deviceType,
      os: row.device.os,
      browser: row.device.browser,
      firstSeenAt: row.device.firstSeenAt.toISOString(),
      lastSeenAt: row.device.lastSeenAt.toISOString(),
      lastIpAddress: row.device.lastIpAddress,
      blocked: row.device.revokedAt !== null,
    },
  }))
}

/** Un compte par membre de l'école : accès, première/dernière connexion, mot de passe encore provisoire. */
export async function getAccountActivity(schoolId: string) {
  const memberships = await getSchoolMemberships(schoolId)
  const byUser = new Map<string, { user: (typeof memberships)[number]['user']; roles: string[]; hasActive: boolean }>()
  for (const { role, status, user } of memberships) {
    const entry = byUser.get(user.id) ?? { user, roles: [], hasActive: false }
    entry.roles.push(role)
    entry.hasActive ||= status === 'ACTIVE'
    byUser.set(user.id, entry)
  }

  const ids = [...byUser.keys()]
  const [stats, open] = await Promise.all([getLoginStatsByUser(ids, schoolId), countOpenAuthSessionsByUser(ids, schoolId)])

  return [...byUser.values()]
    .map(({ user, roles, hasActive }) => ({
      userId: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      roles,
      blocked: !hasActive,
      mustChangePassword: user.mustChangePassword,
      firstLoginAt: iso(stats.get(user.id)?.first ?? null),
      lastLoginAt: iso(stats.get(user.id)?.last ?? null),
      loginCount: stats.get(user.id)?.count ?? 0,
      openSessions: open.get(user.id) ?? 0,
    }))
    .sort((a, b) => `${a.lastName ?? ''} ${a.firstName ?? ''}`.localeCompare(`${b.lastName ?? ''} ${b.firstName ?? ''}`, 'fr'))
}
