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

/** Lecture non cachée d'un bulletin pour génération ou service PDF (T3). */
export async function findReportCardForPdf(reportCardId: string, schoolId: string) {
  return prisma.reportCard.findFirst({
    where: { id: reportCardId, schoolId },
    select: {
      id: true,
      schoolId: true,
      enrollmentId: true,
      termId: true,
      version: true,
      status: true,
      data: true,
      pdfPath: true,
      publishedAt: true,
      revokedAt: true,
      revokeReason: true,
    },
  })
}

/** Bulletins PUBLISHED d'une classe × période, triés alphabétiquement par nom d'élève (impression en lot T3). */
export async function getPublishedReportCardsForBatchPdf(
  schoolId: string,
  classroomId: string,
  termId: string | null,
  limit = 150,
) {
  return prisma.reportCard.findMany({
    where: {
      schoolId,
      status: 'PUBLISHED',
      termId,
      enrollment: { classroomId, deletedAt: null },
    },
    select: {
      id: true,
      schoolId: true,
      version: true,
      status: true,
      data: true,
      pdfPath: true,
      publishedAt: true,
      revokedAt: true,
      revokeReason: true,
    },
    orderBy: [
      { enrollment: { student: { user: { lastName: 'asc' } } } },
      { enrollment: { student: { user: { firstName: 'asc' } } } },
    ],
    take: limit,
  })
}
