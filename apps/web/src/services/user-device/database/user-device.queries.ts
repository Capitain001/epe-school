import { prisma } from '@/lib/prisma'

export async function findUserDevice(userId: string, deviceId: string) {
  return prisma.userDevice.findUnique({
    where: { userId_deviceId: { userId, deviceId } },
    select: { id: true, revokedAt: true },
  })
}

/** Appareil d'un membre de l'école (null si l'appareil n'appartient pas à un de ses membres). */
export async function findUserDeviceInSchool(deviceRowId: string, schoolId: string) {
  return prisma.userDevice.findFirst({
    where: { id: deviceRowId, user: { schools: { some: { schoolId } } } },
    select: { id: true, userId: true, revokedAt: true },
  })
}
