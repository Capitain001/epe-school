import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

export async function upsertPendingHubEnrollmentInTx(
  tx: Prisma.TransactionClient,
  data: {
    schoolId: string
    hubId: string
    publicKeyHex: string
    fingerprint: string
    shortCode: string
    now: Date
  },
) {
  return tx.hubEnrollment.upsert({
    where: { schoolId_hubId: { schoolId: data.schoolId, hubId: data.hubId } },
    create: {
      schoolId: data.schoolId,
      hubId: data.hubId,
      publicKeyHex: data.publicKeyHex,
      fingerprint: data.fingerprint,
      shortCode: data.shortCode,
      status: 'PENDING',
      enrolledAt: data.now,
    },
    update: {
      publicKeyHex: data.publicKeyHex,
      fingerprint: data.fingerprint,
      shortCode: data.shortCode,
      status: 'PENDING',
      enrolledAt: data.now,
      revokedAt: null,
    },
    select: { id: true, schoolId: true, hubId: true, shortCode: true, status: true },
  })
}

export async function activateHubEnrollment(schoolId: string, hubId: string) {
  return prisma.hubEnrollment.update({
    where: { schoolId_hubId: { schoolId, hubId } },
    data: { status: 'ACTIVE', revokedAt: null },
    select: { id: true, schoolId: true, hubId: true, shortCode: true, status: true },
  })
}

export async function revokeHubEnrollment(schoolId: string, hubId: string, now: Date) {
  return prisma.hubEnrollment.update({
    where: { schoolId_hubId: { schoolId, hubId } },
    data: { status: 'REVOKED', revokedAt: now },
    select: { id: true, schoolId: true, hubId: true, status: true, revokedAt: true },
  })
}

export async function touchHubEnrollmentSeenInTx(tx: Prisma.TransactionClient, schoolId: string, hubId: string, now: Date) {
  return tx.hubEnrollment.updateMany({
    where: { schoolId, hubId, status: 'ACTIVE' },
    data: { lastSeenAt: now },
  })
}
