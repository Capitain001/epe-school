import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

const appreciationSelect = {
  id: true,
  enrollmentId: true,
  subjectId: true,
  termId: true,
  authorId: true,
  text: true,
  updatedAt: true,
  subject: { select: { id: true, name: true } },
  author: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
} as const

export async function getSubjectAppreciations(
  schoolId: string,
  filter: { termId: string; classroomId?: string; enrollmentId?: string },
) {
  'use cache'
  cacheTag(CACHE.SUBJECT_APPRECIATION(schoolId))
  cacheLife(CACHE.SUBJECT_APPRECIATION.life)

  return prisma.subjectAppreciation.findMany({
    where: {
      schoolId,
      termId: filter.termId,
      ...(filter.enrollmentId ? { enrollmentId: filter.enrollmentId } : {}),
      ...(filter.classroomId ? { enrollment: { classroomId: filter.classroomId } } : {}),
    },
    select: appreciationSelect,
    orderBy: [{ subject: { name: 'asc' } }],
  })
}

export async function getEnrollmentAppreciationsForReport(
  client: Prisma.TransactionClient | typeof prisma,
  schoolId: string,
  enrollmentId: string,
  termId: string,
) {
  return client.subjectAppreciation.findMany({
    where: { schoolId, enrollmentId, termId },
    select: { subjectId: true, text: true },
  })
}
