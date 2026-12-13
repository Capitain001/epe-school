import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

export async function getAcademicYears(schoolId: string) {
  'use cache'
  cacheTag(CACHE.ACADEMIC_YEAR(schoolId))
  cacheLife(CACHE.ACADEMIC_YEAR.life)

  return prisma.academicYear.findMany({
    where: { schoolId },
    select: { id: true, name: true, startDate: true, endDate: true, isCurrent: true },
    orderBy: [{ isCurrent: 'desc' }, { startDate: 'desc' }],
  })
}
