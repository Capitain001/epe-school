import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const cycleSelect = {
  id: true,
  name: true,
  order: true,
} as const

export async function getCycles(schoolId: string) {
  'use cache'
  cacheTag(CACHE.CYCLE(schoolId))
  cacheLife(CACHE.CYCLE.life)

  return prisma.cycle.findMany({
    where: { schoolId },
    select: cycleSelect,
    orderBy: { order: 'asc' },
  })
}

export async function getCycle(cycleId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.CYCLE(schoolId, cycleId))
  cacheLife(CACHE.CYCLE.life)

  return prisma.cycle.findFirst({
    where: { id: cycleId, schoolId },
    select: cycleSelect,
  })
}
