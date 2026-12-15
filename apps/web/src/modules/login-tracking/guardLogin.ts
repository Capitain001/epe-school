import 'server-only'
import { findUserDevice } from '@/services/user-device/server'
import { readDeviceInfo } from '@/services/user-device/policy'
import { getUserMembershipStatuses } from '@/services/user-school/server'

type HeaderReader = { get(name: string): string | null }

export const BLOCKED_ACCOUNT_MESSAGE = 'Ce compte a été bloqué par l’école'
export const BLOCKED_DEVICE_MESSAGE = 'Cet appareil a été bloqué par l’école'

/** Message de refus à la connexion, ou null. Un compte n'est refusé que s'il n'a plus aucun accès actif. */
export async function getLoginRefusal(userId: string, userAgent: string | null, headers: HeaderReader) {
  const statuses = await getUserMembershipStatuses(userId)
  if (statuses.length > 0 && !statuses.includes('ACTIVE') && statuses.includes('SUSPENDED')) return BLOCKED_ACCOUNT_MESSAGE

  const device = await findUserDevice(userId, readDeviceInfo(headers, userAgent).deviceId)
  if (device?.revokedAt) return BLOCKED_DEVICE_MESSAGE
  return null
}
