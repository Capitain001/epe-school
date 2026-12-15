import { prisma } from '@/lib/prisma'
import type { DeviceInfo } from '../policy'

/** Crée l'appareil à sa première connexion, sinon met à jour sa dernière apparition. */
export async function upsertUserDevice(data: DeviceInfo & { userId: string; ipAddress: string | null }) {
  const { userId, deviceId, deviceType, os, browser, ipAddress } = data
  return prisma.userDevice.upsert({
    where: { userId_deviceId: { userId, deviceId } },
    create: { userId, deviceId, deviceType, os, browser, lastIpAddress: ipAddress },
    update: { lastSeenAt: new Date(), lastIpAddress: ipAddress, deviceType, os, browser },
    select: { id: true, revokedAt: true, firstSeenAt: true },
  })
}

export async function setUserDeviceBlocked(deviceRowId: string, blocked: boolean) {
  return prisma.userDevice.update({
    where: { id: deviceRowId },
    data: { revokedAt: blocked ? new Date() : null },
    select: { id: true },
  })
}
