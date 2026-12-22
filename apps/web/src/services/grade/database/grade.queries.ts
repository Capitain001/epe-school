import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

const gradeSelect = {
  id: true,
  evaluationId: true,
  enrollmentId: true,
  score: true,
  status: true,
  remark: true,
  updatedAt: true,
  enrollment: {
    select: {
      id: true,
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

export async function getGradesByEvaluation(schoolId: string, evaluationId: string) {
  'use cache'
  cacheTag(CACHE.GRADE(schoolId))
  cacheLife(CACHE.GRADE.life)

  return prisma.grade.findMany({
    where: { schoolId, evaluationId },
    select: gradeSelect,
    orderBy: [{ enrollment: { student: { user: { lastName: 'asc' } } } }],
  })
}

/** Lecture non cachée des notes d'une inscription pour une période (ou toute l'année si `termId` est null). */
export async function getEnrollmentGradesForReport(
  client: Prisma.TransactionClient | typeof prisma,
  schoolId: string,
  enrollmentId: string,
  termId: string | null,
) {
  return client.grade.findMany({
    where: {
      schoolId,
      enrollmentId,
      evaluation: {
        deletedAt: null,
        ...(termId ? { termId } : {}),
      },
    },
    select: {
      status: true,
      score: true,
      evaluation: {
        select: {
          subjectId: true,
          maxScore: true,
          coefficient: true,
          subject: { select: { id: true, name: true, code: true } },
        },
      },
    },
  })
}

/** Notes de toute une classe pour une période (calcul du rang et stats de classe, T3). */
export async function getClassroomGradesForReport(
  schoolId: string,
  enrollmentIds: string[],
  termId: string | null,
) {
  if (enrollmentIds.length === 0) return []
  return prisma.grade.findMany({
    where: {
      schoolId,
      enrollmentId: { in: enrollmentIds },
      evaluation: {
        deletedAt: null,
        ...(termId ? { termId } : {}),
      },
    },
    select: {
      enrollmentId: true,
      status: true,
      score: true,
      evaluation: {
        select: {
          subjectId: true,
          maxScore: true,
          coefficient: true,
        },
      },
    },
  })
}
