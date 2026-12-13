import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const gradeLevelSelect = {
  id: true,
  cycleId: true,
  name: true,
  order: true,
  cycle: { select: { id: true, name: true } },
} as const

export async function getGradeLevels(schoolId: string) {
  'use cache'
  cacheTag(CACHE.GRADE_LEVEL(schoolId))
  cacheLife(CACHE.GRADE_LEVEL.life)

  return prisma.gradeLevel.findMany({
    where: { schoolId },
    select: gradeLevelSelect,
    orderBy: [{ cycle: { order: 'asc' } }, { order: 'asc' }, { name: 'asc' }],
  })
}

export async function getGradeLevel(gradeLevelId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.GRADE_LEVEL(schoolId, gradeLevelId))
  cacheLife(CACHE.GRADE_LEVEL.life)

  return prisma.gradeLevel.findFirst({
    where: { id: gradeLevelId, schoolId },
    select: gradeLevelSelect,
  })
}
