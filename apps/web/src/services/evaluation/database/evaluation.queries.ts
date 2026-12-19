import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'

const evaluationSelect = {
  id: true,
  classroomId: true,
  subjectId: true,
  termId: true,
  type: true,
  title: true,
  coefficient: true,
  maxScore: true,
  heldAt: true,
  isLocked: true,
  createdAt: true,
  classroom: { select: { id: true, name: true } },
  subject: { select: { id: true, name: true, code: true } },
  term: { select: { id: true, name: true } },
  _count: { select: { grades: true } },
} as const

export async function getEvaluations(
  schoolId: string,
  filter?: { classroomId?: string; termId?: string; subjectId?: string },
) {
  'use cache'
  cacheTag(CACHE.EVALUATION(schoolId))
  cacheLife(CACHE.EVALUATION.life)

  return prisma.evaluation.findMany({
    where: {
      schoolId,
      deletedAt: null,
      ...(filter?.classroomId ? { classroomId: filter.classroomId } : {}),
      ...(filter?.termId ? { termId: filter.termId } : {}),
      ...(filter?.subjectId ? { subjectId: filter.subjectId } : {}),
    },
    select: evaluationSelect,
    orderBy: [{ heldAt: 'desc' }, { createdAt: 'desc' }],
  })
}

/** Lecture non cachée (dans une transaction) pour contrôler le verrou `isLocked` et `maxScore`. */
export async function findEvaluationForGrading(
  tx: Prisma.TransactionClient,
  evaluationId: string,
  schoolId: string,
) {
  return tx.evaluation.findFirst({
    where: { id: evaluationId, schoolId, deletedAt: null },
    select: { id: true, classroomId: true, maxScore: true, isLocked: true },
  })
}
