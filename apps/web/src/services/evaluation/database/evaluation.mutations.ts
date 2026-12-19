import { ERRORS, ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateEvaluationOutput, UpdateEvaluationDataOutput } from '../validation'

const evaluationMutationSelect = {
  id: true,
  isLocked: true,
  maxScore: true,
  coefficient: true,
} as const

export async function createEvaluation(data: CreateEvaluationOutput & { schoolId: string }) {
  const record = await tryConstraint(
    prisma.evaluation.create({ data, select: evaluationMutationSelect }),
  )

  await invalidateEvent('EVALUATION_CREATED', data.schoolId)
  return record
}

export async function updateEvaluation(
  evaluationId: string,
  schoolId: string,
  data: UpdateEvaluationDataOutput,
) {
  const existing = await prisma.evaluation.findFirst({
    where: { id: evaluationId, schoolId, deletedAt: null },
    select: { id: true, isLocked: true },
  })
  if (!existing) throw new AppError({ message: ERRORS.DB.NOT_FOUND, code: ERROR_CODES.NOT_FOUND })
  if (existing.isLocked) throw new AppError({ message: ERRORS.EVALUATION.LOCKED, code: ERROR_CODES.CONFLICT })

  const record = await tryConstraint(
    prisma.evaluation.update({
      where: { id: evaluationId, schoolId, deletedAt: null },
      data,
      select: evaluationMutationSelect,
    }),
  )

  await invalidateEvent('EVALUATION_UPDATED', schoolId, evaluationId)
  return record
}

export async function setEvaluationLocked(evaluationId: string, schoolId: string, isLocked: boolean) {
  const record = await tryConstraint(
    prisma.evaluation.update({
      where: { id: evaluationId, schoolId, deletedAt: null },
      data: { isLocked },
      select: evaluationMutationSelect,
    }),
  )

  await invalidateEvent('EVALUATION_UPDATED', schoolId, evaluationId)
  return record
}

export async function removeEvaluation(evaluationId: string, schoolId: string) {
  const existing = await prisma.evaluation.findFirst({
    where: { id: evaluationId, schoolId, deletedAt: null },
    select: { id: true, isLocked: true },
  })
  if (!existing) throw new AppError({ message: ERRORS.DB.NOT_FOUND, code: ERROR_CODES.NOT_FOUND })
  if (existing.isLocked) throw new AppError({ message: ERRORS.EVALUATION.LOCKED, code: ERROR_CODES.CONFLICT })

  await tryConstraint(
    prisma.evaluation.update({
      where: { id: evaluationId, schoolId, deletedAt: null },
      data: { deletedAt: new Date() },
      select: { id: true },
    }),
  )

  await invalidateEvent('EVALUATION_REMOVED', schoolId, evaluationId)
  return { id: evaluationId }
}
