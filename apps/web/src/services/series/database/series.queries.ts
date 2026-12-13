import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const seriesSelect = {
  id: true,
  name: true,
  description: true,
} as const

export async function getSeriesList(schoolId: string) {
  'use cache'
  cacheTag(CACHE.SERIES(schoolId))
  cacheLife(CACHE.SERIES.life)

  return prisma.series.findMany({
    where: { schoolId },
    select: seriesSelect,
    orderBy: { name: 'asc' },
  })
}

export async function getSeries(seriesId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.SERIES(schoolId, seriesId))
  cacheLife(CACHE.SERIES.life)

  return prisma.series.findFirst({
    where: { id: seriesId, schoolId },
    select: seriesSelect,
  })
}
