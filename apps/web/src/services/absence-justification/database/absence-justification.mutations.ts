import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import { isValidJustificationRange } from '../policy'
import type { CreateAbsenceJustificationOutput } from '../validation'

const justificationMutationSelect = {
  id: true,
  status: true,
  reviewedAt: true,
  reviewNote: true,
} as const

export async function createAbsenceJustification(
  data: CreateAbsenceJustificationOutput & { schoolId: string; submittedById: string },
) {
  if (!isValidJustificationRange(data.fromDate, data.toDate)) {
    throw new AppError({
      message: 'La date de fin doit être postérieure ou égale à la date de début',
      code: ERROR_CODES.BAD_REQUEST,
    })
  }

  const record = await tryConstraint(
    prisma.absenceJustification.create({ data, select: justificationMutationSelect }),
  )

  await invalidateEvent('ABSENCE_JUSTIFICATION_CREATED', data.schoolId)
  return record
}

/** Mise à jour transactionnelle (orchestrée par `modules/attendance/reviewJustification`). */
export async function markJustificationReviewedInTx(
  tx: Prisma.TransactionClient,
  justificationId: string,
  schoolId: string,
  data: { status: 'APPROVED' | 'REJECTED'; reviewedById: string; reviewNote?: string | null },
) {
  return tryConstraint(
    tx.absenceJustification.update({
      where: { id: justificationId, schoolId },
      data: {
        status: data.status,
        reviewedById: data.reviewedById,
        reviewedAt: new Date(),
        ...(data.reviewNote !== undefined ? { reviewNote: data.reviewNote } : {}),
      },
      select: justificationMutationSelect,
    }),
  )
}
