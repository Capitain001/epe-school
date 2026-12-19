import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateTimePeriodOutput, UpdateTimePeriodDataOutput } from '../validation'

const timePeriodSelect = {
  id: true,
  label: true,
  order: true,
  startTime: true,
  endTime: true,
  isBreak: true,
} as const

export async function createTimePeriod(data: CreateTimePeriodOutput & { schoolId: string }) {
  const period = await tryConstraint(
    prisma.timePeriod.create({ data, select: timePeriodSelect }),
  )

  await invalidateEvent('TIME_PERIOD_CREATED', data.schoolId)
  return period
}

export async function updateTimePeriod(timePeriodId: string, schoolId: string, data: UpdateTimePeriodDataOutput) {
  const period = await tryConstraint(
    prisma.timePeriod.update({
      where: { id: timePeriodId, schoolId },
      data,
      select: timePeriodSelect,
    }),
  )

  await invalidateEvent('TIME_PERIOD_UPDATED', schoolId, timePeriodId)
  return period
}

export async function deleteTimePeriod(timePeriodId: string, schoolId: string) {
  await tryConstraint(
    prisma.timePeriod.delete({ where: { id: timePeriodId, schoolId }, select: { id: true } }),
  )

  await invalidateEvent('TIME_PERIOD_DELETED', schoolId, timePeriodId)
  return { id: timePeriodId }
}
