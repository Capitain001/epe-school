import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const termSelect = {
  id: true,
  academicYearId: true,
  name: true,
  startDate: true,
  endDate: true,
} as const

export async function getTerms(schoolId: string, academicYearId?: string) {
  'use cache'
  cacheTag(CACHE.TERM(schoolId))
  cacheLife(CACHE.TERM.life)

  return prisma.term.findMany({
    where: { schoolId, ...(academicYearId ? { academicYearId } : {}) },
    select: termSelect,
    orderBy: [{ startDate: 'asc' }, { endDate: 'asc' }],
  })
}

export async function getTerm(termId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.TERM(schoolId, termId))
  cacheLife(CACHE.TERM.life)

  return prisma.term.findFirst({
    where: { id: termId, schoolId },
    select: termSelect,
  })
}

/** Lecture non cachée d'une période (snapshot bulletin T3). */
export async function findTermForReport(termId: string, schoolId: string) {
  return prisma.term.findFirst({
    where: { id: termId, schoolId },
    select: termSelect,
  })
}
