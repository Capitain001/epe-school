import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import { validateGradingScale } from '../policy'
import type { CreateGradingScaleOutput, UpdateGradingScaleDataOutput } from '../validation'

const gradingScaleMutationSelect = {
  id: true,
  cycleId: true,
  name: true,
  maxScore: true,
  passMark: true,
  honors: true,
} as const

export async function createGradingScale(data: CreateGradingScaleOutput & { schoolId: string }) {
  const verdict = validateGradingScale(data)
  if (!verdict.ok) throw new AppError({ message: verdict.reason, code: ERROR_CODES.BAD_REQUEST })

  const scale = await tryConstraint(
    prisma.gradingScale.create({ data, select: gradingScaleMutationSelect }),
  )

  await invalidateEvent('GRADING_SCALE_CREATED', data.schoolId)
  return scale
}

export async function updateGradingScale(
  gradingScaleId: string,
  schoolId: string,
  data: UpdateGradingScaleDataOutput,
) {
  const current = await prisma.gradingScale.findFirst({
    where: { id: gradingScaleId, schoolId },
    select: { maxScore: true, passMark: true, honors: true },
  })
  if (!current) throw new AppError({ message: 'Échelle de notation introuvable', code: ERROR_CODES.NOT_FOUND })

  const verdict = validateGradingScale({
    maxScore: data.maxScore ?? current.maxScore,
    passMark: data.passMark ?? current.passMark,
    honors: (data.honors ?? (current.honors as { min: number; label: string }[])) ?? [],
  })
  if (!verdict.ok) throw new AppError({ message: verdict.reason, code: ERROR_CODES.BAD_REQUEST })

  const scale = await tryConstraint(
    prisma.gradingScale.update({
      where: { id: gradingScaleId, schoolId },
      data,
      select: gradingScaleMutationSelect,
    }),
  )

  await invalidateEvent('GRADING_SCALE_UPDATED', schoolId, gradingScaleId)
  return scale
}

export async function deleteGradingScale(gradingScaleId: string, schoolId: string) {
  await tryConstraint(
    prisma.gradingScale.delete({ where: { id: gradingScaleId, schoolId }, select: { id: true } }),
  )

  await invalidateEvent('GRADING_SCALE_DELETED', schoolId, gradingScaleId)
  return { id: gradingScaleId }
}
