import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { canReviewJustification } from '@/services/absence-justification/policy'
import {
  findJustificationForReview,
  markJustificationReviewedInTx,
} from '@/services/absence-justification/server'
import { markAttendancesJustifiedInTx } from '@/services/attendance/server'
import type { ReviewAbsenceJustificationDataOutput } from '@/services/absence-justification/validation'

/**
 * Révision d'une demande de justification en UNE transaction :
 * si `APPROVED`, tous les pointages `ABSENT`/`LATE` de l'inscription compris dans
 * `[fromDate, toDate]` passent à `justified = true` dans la même transaction.
 */
export async function reviewAbsenceJustification(
  justificationId: string,
  schoolId: string,
  reviewedById: string,
  input: ReviewAbsenceJustificationDataOutput,
) {
  const existing = await findJustificationForReview(prisma, justificationId, schoolId)
  if (!existing) {
    throw new AppError({ message: 'Demande de justification introuvable dans cette école', code: ERROR_CODES.NOT_FOUND })
  }
  const verdict = canReviewJustification(existing.status)
  if (!verdict.ok) {
    throw new AppError({ message: verdict.reason, code: ERROR_CODES.CONFLICT })
  }

  const result = await prisma.$transaction(async (tx) => {
    const fresh = await findJustificationForReview(tx, justificationId, schoolId)
    if (!fresh) {
      throw new AppError({ message: 'Demande de justification introuvable dans cette école', code: ERROR_CODES.NOT_FOUND })
    }
    const freshVerdict = canReviewJustification(fresh.status)
    if (!freshVerdict.ok) {
      throw new AppError({ message: freshVerdict.reason, code: ERROR_CODES.CONFLICT })
    }

    const updated = await markJustificationReviewedInTx(tx, justificationId, schoolId, {
      status: input.decision,
      reviewedById,
      reviewNote: input.reviewNote,
    })

    const justifiedCount =
      input.decision === 'APPROVED'
        ? await markAttendancesJustifiedInTx(tx, {
            schoolId,
            enrollmentId: fresh.enrollmentId,
            fromDate: fresh.fromDate,
            toDate: fresh.toDate,
          })
        : 0

    return { justification: updated, justifiedCount }
  })

  await invalidateEvent('ABSENCE_JUSTIFICATION_REVIEWED', schoolId, justificationId)
  return result
}
