import { ERRORS, ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { findEnrollmentForGradingInTx } from '@/services/enrollment/server'
import { findEvaluationForGrading } from '@/services/evaluation/server'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import { validateGradeEntry } from '../policy'
import type { SaveGradeOutput } from '../validation'

const gradeMutationSelect = {
  id: true,
  evaluationId: true,
  enrollmentId: true,
  score: true,
  status: true,
  remark: true,
} as const

/**
 * Saisie / mise à jour d'une note :
 * vérifie dans la MÊME transaction que l'évaluation n'est pas verrouillée,
 * que l'inscription appartient à la classe, et que `score` respecte `status` et `maxScore`.
 */
export async function saveGrade(data: SaveGradeOutput & { schoolId: string }) {
  const { schoolId, evaluationId, enrollmentId, status, remark } = data

  const grade = await prisma.$transaction(async (tx) => {
    const evaluation = await findEvaluationForGrading(tx, evaluationId, schoolId)
    if (!evaluation) {
      throw new AppError({ message: 'Évaluation introuvable dans cette école', code: ERROR_CODES.NOT_FOUND })
    }
    if (evaluation.isLocked) {
      throw new AppError({ message: ERRORS.EVALUATION.LOCKED, code: ERROR_CODES.CONFLICT })
    }

    const enrollment = await findEnrollmentForGradingInTx(tx, enrollmentId, schoolId)
    if (!enrollment || enrollment.classroomId !== evaluation.classroomId) {
      throw new AppError({ message: ERRORS.EVALUATION.FOREIGN_ENROLLMENT, code: ERROR_CODES.BAD_REQUEST })
    }

    const verdict = validateGradeEntry({ status, score: data.score, maxScore: evaluation.maxScore })
    if (!verdict.ok) {
      throw new AppError({ message: verdict.reason, code: ERROR_CODES.BAD_REQUEST })
    }

    return tryConstraint(
      tx.grade.upsert({
        where: { evaluationId_enrollmentId: { evaluationId, enrollmentId } },
        create: {
          schoolId,
          evaluationId,
          enrollmentId,
          status,
          score: verdict.score,
          remark: remark ?? null,
        },
        update: {
          status,
          score: verdict.score,
          ...(remark !== undefined ? { remark } : {}),
        },
        select: gradeMutationSelect,
      }),
    )
  })

  await invalidateEvent('GRADE_SAVED', schoolId)
  return grade
}
