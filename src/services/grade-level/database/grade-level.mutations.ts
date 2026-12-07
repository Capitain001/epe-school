import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateGradeLevelOutput, UpdateGradeLevelOutput } from '../validation'

const gradeLevelSelect = {
  id: true,
  cycleId: true,
  name: true,
  order: true,
} as const

export async function createGradeLevel(data: CreateGradeLevelOutput & { schoolId: string }) {
  const gradeLevel = await tryConstraint(
    prisma.gradeLevel.create({ data, select: gradeLevelSelect }),
  )

  await invalidateEvent('GRADE_LEVEL_CREATED', data.schoolId)
  return gradeLevel
}

export async function updateGradeLevel(gradeLevelId: string, schoolId: string, data: UpdateGradeLevelOutput['data']) {
  const gradeLevel = await tryConstraint(
    prisma.gradeLevel.update({
      where: { id: gradeLevelId, schoolId },
      data,
      select: gradeLevelSelect,
    }),
  )

  await invalidateEvent('GRADE_LEVEL_UPDATED', schoolId, gradeLevelId)
  return gradeLevel
}

export async function deleteGradeLevel(gradeLevelId: string, schoolId: string) {
  await tryConstraint(
    prisma.gradeLevel.delete({ where: { id: gradeLevelId, schoolId }, select: { id: true } }),
  )

  await invalidateEvent('GRADE_LEVEL_DELETED', schoolId, gradeLevelId)
  return { id: gradeLevelId }
}
