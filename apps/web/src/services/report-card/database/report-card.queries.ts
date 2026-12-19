import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

const reportCardSelect = {
  id: true,
  enrollmentId: true,
  termId: true,
  version: true,
  status: true,
  data: true,
  publishedAt: true,
  revokedAt: true,
  revokeReason: true,
  createdAt: true,
  term: { select: { id: true, name: true } },
  enrollment: {
    select: {
      id: true,
      classroom: { select: { id: true, name: true } },
      student: {
        select: {
          id: true,
          matricule: true,
          user: { select: { firstName: true, lastName: true } },
        },
      },
    },
  },
} as const

export async function getReportCards(
  schoolId: string,
  filter?: { classroomId?: string; termId?: string | null; enrollmentId?: string },
) {
  'use cache'
  cacheTag(CACHE.REPORT_CARD(schoolId))
  cacheLife(CACHE.REPORT_CARD.life)

  return prisma.reportCard.findMany({
    where: {
      schoolId,
      ...(filter?.enrollmentId ? { enrollmentId: filter.enrollmentId } : {}),
      ...(filter?.termId !== undefined ? { termId: filter.termId } : {}),
      ...(filter?.classroomId ? { enrollment: { classroomId: filter.classroomId } } : {}),
    },
    select: reportCardSelect,
    orderBy: [{ createdAt: 'desc' }],
  })
}

export async function findExistingReportCardVersions(
  client: Prisma.TransactionClient | typeof prisma,
  schoolId: string,
  enrollmentId: string,
  termId: string | null,
) {
  return client.reportCard.findMany({
    where: { schoolId, enrollmentId, termId },
    select: { id: true, version: true, status: true },
  })
}
