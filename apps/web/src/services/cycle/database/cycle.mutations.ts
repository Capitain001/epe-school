import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateCycleOutput, UpdateCycleOutput } from '../validation'

const cycleSelect = {
  id: true,
  name: true,
  order: true,
} as const

export async function createCycle(data: CreateCycleOutput & { schoolId: string }) {
  const cycle = await tryConstraint(
    prisma.cycle.create({ data, select: cycleSelect }),
  )

  await invalidateEvent('CYCLE_CREATED', data.schoolId)
  return cycle
}

export async function updateCycle(cycleId: string, schoolId: string, data: UpdateCycleOutput['data']) {
  const cycle = await tryConstraint(
    prisma.cycle.update({
      where: { id: cycleId, schoolId },
      data,
      select: cycleSelect,
    }),
  )

  await invalidateEvent('CYCLE_UPDATED', schoolId, cycleId)
  return cycle
}

export async function deleteCycle(cycleId: string, schoolId: string) {
  await tryConstraint(
    prisma.cycle.delete({ where: { id: cycleId, schoolId }, select: { id: true } }),
  )

  await invalidateEvent('CYCLE_DELETED', schoolId, cycleId)
  return { id: cycleId }
}
