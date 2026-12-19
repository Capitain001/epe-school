import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const timePeriodSelect = {
  id: true,
  label: true,
  order: true,
  startTime: true,
  endTime: true,
  isBreak: true,
} as const

export async function getTimePeriods(schoolId: string) {
  'use cache'
  cacheTag(CACHE.TIME_PERIOD(schoolId))
  cacheLife(CACHE.TIME_PERIOD.life)

  return prisma.timePeriod.findMany({
    where: { schoolId },
    select: timePeriodSelect,
    orderBy: [{ order: 'asc' }, { startTime: 'asc' }],
  })
}

export async function getTimePeriod(timePeriodId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.TIME_PERIOD(schoolId, timePeriodId))
  cacheLife(CACHE.TIME_PERIOD.life)

  return prisma.timePeriod.findFirst({
    where: { id: timePeriodId, schoolId },
    select: timePeriodSelect,
  })
}

/** Lecture non cachée pour vérifier l'existence et `isBreak` avant d'écrire un créneau. */
export async function getTimePeriodForSlot(timePeriodId: string, schoolId: string) {
  return prisma.timePeriod.findFirst({
    where: { id: timePeriodId, schoolId },
    select: { id: true, startTime: true, endTime: true, isBreak: true },
  })
}
