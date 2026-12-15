import 'server-only'
import { ERROR_CODES } from '@/config'
import { AppError } from '@/utils/server/error'
import { deleteAuthSessions, findAuthSessionIdsOfUserInSchool } from '@/services/session/server'
import {
  findUserSessionInSchool,
  getOpenAuthSessionIdsOfDevice,
  markUserSessionsRevoked,
} from '@/services/user-session/server'
import { findUserDeviceInSchool, setUserDeviceBlocked } from '@/services/user-device/server'
import { getUserRolesInSchool, setMembershipsBlocked } from '@/services/user-school/server'

/**
 * Garde commune : on n'agit pas sur son propre compte, et les comptes ADMIN / DIRECTOR ne se bloquent pas
 * depuis cet écran (verrouiller la direction hors de son école serait irrécupérable).
 */
async function assertMayRestrict(callerId: string, schoolId: string, targetUserId: string) {
  if (callerId === targetUserId) {
    throw new AppError({ message: 'Vous ne pouvez pas agir sur votre propre compte', code: ERROR_CODES.CONFLICT })
  }
  const roles = await getUserRolesInSchool(schoolId, targetUserId)
  if (roles.length === 0) throw new AppError({ message: 'Compte introuvable', code: ERROR_CODES.NOT_FOUND })
  if (roles.some((role) => role === 'ADMIN' || role === 'DIRECTOR')) {
    throw new AppError({ message: 'Ce compte ne peut pas être bloqué depuis cet écran', code: ERROR_CODES.FORBIDDEN })
  }
}

async function cutSessions(authSessionIds: string[]) {
  await deleteAuthSessions(authSessionIds)
  await markUserSessionsRevoked(authSessionIds, 'ADMIN_REVOKED')
}

/** Suspend l'accès à l'école et déconnecte immédiatement toutes les sessions de ce membre sur elle. */
export async function blockMember(callerId: string, schoolId: string, userId: string) {
  await assertMayRestrict(callerId, schoolId, userId)
  await setMembershipsBlocked(schoolId, userId, true)
  await cutSessions(await findAuthSessionIdsOfUserInSchool(userId, schoolId))
  return { userId }
}

export async function unblockMember(schoolId: string, userId: string) {
  const roles = await getUserRolesInSchool(schoolId, userId)
  if (roles.length === 0) throw new AppError({ message: 'Compte introuvable', code: ERROR_CODES.NOT_FOUND })
  await setMembershipsBlocked(schoolId, userId, false)
  return { userId }
}

/** Déconnecte une session précise (le compte et l'appareil restent autorisés). */
export async function revokeSession(callerId: string, schoolId: string, userSessionId: string) {
  const session = await findUserSessionInSchool(userSessionId, schoolId)
  if (!session) throw new AppError({ message: 'Connexion introuvable', code: ERROR_CODES.NOT_FOUND })
  if (session.userId === callerId) {
    throw new AppError({ message: 'Vous ne pouvez pas agir sur votre propre compte', code: ERROR_CODES.CONFLICT })
  }
  if (session.authSessionId) await cutSessions([session.authSessionId])
  return { id: session.id }
}

/** Bloque l'appareil : ses sessions sont coupées et il ne peut plus ouvrir de session pour ce compte. */
export async function blockDevice(callerId: string, schoolId: string, deviceRowId: string) {
  const device = await findUserDeviceInSchool(deviceRowId, schoolId)
  if (!device) throw new AppError({ message: 'Appareil introuvable', code: ERROR_CODES.NOT_FOUND })
  await assertMayRestrict(callerId, schoolId, device.userId)
  await setUserDeviceBlocked(device.id, true)
  await cutSessions(await getOpenAuthSessionIdsOfDevice(device.id))
  return { id: device.id }
}

export async function unblockDevice(schoolId: string, deviceRowId: string) {
  const device = await findUserDeviceInSchool(deviceRowId, schoolId)
  if (!device) throw new AppError({ message: 'Appareil introuvable', code: ERROR_CODES.NOT_FOUND })
  await setUserDeviceBlocked(device.id, false)
  return { id: device.id }
}
