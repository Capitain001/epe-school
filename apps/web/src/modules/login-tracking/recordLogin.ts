import 'server-only'
import { createUserSession } from '@/services/user-session/server'
import { upsertUserDevice } from '@/services/user-device/server'
import { readDeviceInfo } from '@/services/user-device/policy'

type HeaderReader = { get(name: string): string | null }
type NewSession = { id: string; userId: string; ipAddress?: string | null; userAgent?: string | null; expiresAt?: Date | null }

/** Appelé par Better Auth à CHAQUE ouverture de session : le suivi ne dépend pas du client. */
export async function recordLogin(session: NewSession, headers: HeaderReader) {
  const ipAddress = session.ipAddress ?? null
  const userAgent = session.userAgent ?? null
  const device = await upsertUserDevice({
    ...readDeviceInfo(headers, userAgent),
    userId: session.userId,
    ipAddress,
  })
  await createUserSession({
    userId: session.userId,
    deviceId: device.id,
    ipAddress,
    userAgent,
    authSessionId: session.id,
    expiresAt: session.expiresAt ?? null,
  })
}
