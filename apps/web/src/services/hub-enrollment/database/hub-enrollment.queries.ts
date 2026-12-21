import { prisma } from '@/lib/prisma'

const enrollmentSelect = {
  id: true,
  schoolId: true,
  hubId: true,
  publicKeyHex: true,
  fingerprint: true,
  shortCode: true,
  status: true,
  enrolledAt: true,
  lastSeenAt: true,
  revokedAt: true,
} as const

export async function findHubEnrollment(schoolId: string, hubId: string) {
  return prisma.hubEnrollment.findUnique({
    where: { schoolId_hubId: { schoolId, hubId } },
    select: enrollmentSelect,
  })
}

export async function findActiveHubEnrollmentForSchool(schoolId: string) {
  return prisma.hubEnrollment.findFirst({
    where: { schoolId, status: 'ACTIVE' },
    select: enrollmentSelect,
  })
}

export async function getHubEnrollmentsForSchool(schoolId: string) {
  return prisma.hubEnrollment.findMany({
    where: { schoolId },
    select: enrollmentSelect,
    orderBy: { enrolledAt: 'desc' },
  })
}
