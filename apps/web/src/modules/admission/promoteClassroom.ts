import 'server-only'
import * as v from 'valibot'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { findApplicableFeeStructures } from '@/services/fee-structure/server'
import { createStudentFeesInTx } from '@/services/student-fee/server'
import { AppError } from '@/utils/server/error'
import { planClassroomPromotion } from './promoteClassroomPolicy'

const uuid = v.pipe(v.string(), v.uuid('Identifiant invalide'))

export const promoteClassroomSchema = v.object({
  sourceClassroomId: uuid,
  targetAcademicYearId: uuid,
  promotedClassroomId: v.optional(v.nullable(uuid)),
  repeatClassroomId: v.optional(v.nullable(uuid)),
  dryRun: v.optional(v.boolean()),
})

export type PromoteClassroomInput = v.InferInput<typeof promoteClassroomSchema>
export type PromoteClassroomOutput = v.InferOutput<typeof promoteClassroomSchema>

/**
 * Réinscription en lot d'une classe vers une année cible (Lot 4.2.a).
 * - `dryRun = true` : calcule et retourne le plan sans aucune écriture.
 * - `dryRun = false` : exécute en UNE transaction pour la classe (clôture `COMPLETED`,
 *   création des nouvelles `Enrollment`, génération des `StudentFee` de l'année cible).
 */
export async function promoteClassroom(schoolId: string, input: PromoteClassroomOutput) {
  const dryRun = input.dryRun ?? true

  const [sourceClassroom, targetYear, promotedClassroom, repeatClassroom] = await Promise.all([
    prisma.classroom.findFirst({
      where: { id: input.sourceClassroomId, schoolId, deletedAt: null },
      select: { id: true, name: true, academicYearId: true, gradeLevelId: true },
    }),
    prisma.academicYear.findFirst({
      where: { id: input.targetAcademicYearId, schoolId },
      select: { id: true, name: true },
    }),
    input.promotedClassroomId
      ? prisma.classroom.findFirst({
          where: { id: input.promotedClassroomId, schoolId, deletedAt: null },
          select: { id: true, name: true, academicYearId: true, gradeLevelId: true, seriesId: true },
        })
      : Promise.resolve(null),
    input.repeatClassroomId
      ? prisma.classroom.findFirst({
          where: { id: input.repeatClassroomId, schoolId, deletedAt: null },
          select: { id: true, name: true, academicYearId: true, gradeLevelId: true, seriesId: true },
        })
      : Promise.resolve(null),
  ])

  if (!sourceClassroom) {
    throw new AppError({ message: 'Classe source introuvable.', code: ERROR_CODES.NOT_FOUND, reason: 'CLASSROOM_NOT_FOUND' })
  }
  if (!targetYear) {
    throw new AppError({ message: 'Année scolaire cible introuvable.', code: ERROR_CODES.NOT_FOUND, reason: 'ACADEMIC_YEAR_NOT_FOUND' })
  }
  if (sourceClassroom.academicYearId === targetYear.id) {
    throw new AppError({
      message: 'L’année cible doit être différente de l’année de la classe source.',
      code: ERROR_CODES.BAD_REQUEST,
      reason: 'PROMOTION_SAME_YEAR',
    })
  }
  if (input.promotedClassroomId) {
    if (!promotedClassroom) {
      throw new AppError({ message: 'Classe cible des admis introuvable.', code: ERROR_CODES.NOT_FOUND, reason: 'CLASSROOM_NOT_FOUND' })
    }
    if (promotedClassroom.academicYearId !== targetYear.id) {
      throw new AppError({
        message: 'La classe cible des admis n’appartient pas à l’année cible.',
        code: ERROR_CODES.BAD_REQUEST,
        reason: 'PROMOTION_TARGET_YEAR_MISMATCH',
      })
    }
  }
  if (input.repeatClassroomId) {
    if (!repeatClassroom) {
      throw new AppError({ message: 'Classe cible des redoublants introuvable.', code: ERROR_CODES.NOT_FOUND, reason: 'CLASSROOM_NOT_FOUND' })
    }
    if (repeatClassroom.academicYearId !== targetYear.id) {
      throw new AppError({
        message: 'La classe cible des redoublants n’appartient pas à l’année cible.',
        code: ERROR_CODES.BAD_REQUEST,
        reason: 'PROMOTION_TARGET_YEAR_MISMATCH',
      })
    }
    if (repeatClassroom.gradeLevelId !== sourceClassroom.gradeLevelId) {
      throw new AppError({
        message: 'La classe de redoublement doit être du même niveau que la classe source.',
        code: ERROR_CODES.BAD_REQUEST,
        reason: 'PROMOTION_REPEAT_LEVEL_MISMATCH',
      })
    }
  }

  const [sourceEnrollments, targetYearEnrollments] = await Promise.all([
    prisma.enrollment.findMany({
      where: {
        schoolId,
        classroomId: sourceClassroom.id,
        status: 'ACTIVE',
        deletedAt: null,
      },
      select: {
        id: true,
        studentId: true,
        finalDecision: true,
        student: {
          select: {
            matricule: true,
            user: { select: { firstName: true, lastName: true } },
          },
        },
      },
      orderBy: [{ student: { user: { lastName: 'asc' } } }, { student: { user: { firstName: 'asc' } } }],
    }),
    prisma.enrollment.findMany({
      where: {
        schoolId,
        deletedAt: null,
        classroom: { academicYearId: targetYear.id },
      },
      select: { studentId: true },
    }),
  ])

  const existingTargetStudentIds = new Set(targetYearEnrollments.map((e) => e.studentId))

  const plan = planClassroomPromotion(
    sourceEnrollments.map((e) => ({
      enrollmentId: e.id,
      studentId: e.studentId,
      matricule: e.student.matricule,
      studentName: `${e.student.user.lastName.toUpperCase()} ${e.student.user.firstName}`,
      finalDecision: e.finalDecision,
    })),
    existingTargetStudentIds,
    {
      promotedClassroomId: promotedClassroom?.id ?? null,
      repeatClassroomId: repeatClassroom?.id ?? null,
    },
  )

  if (dryRun) {
    return {
      dryRun: true as const,
      sourceClassroomName: sourceClassroom.name,
      targetAcademicYearName: targetYear.name,
      plan,
      createdEnrollmentsCount: 0,
      closedEnrollmentsCount: 0,
      createdFeesCount: 0,
    }
  }

  if (plan.errors.length > 0) {
    throw new AppError({
      message: `${plan.errors.length} élève(s) sans classe cible configurée. Complétez le mapping avant de confirmer.`,
      code: ERROR_CODES.BAD_REQUEST,
      reason: 'PROMOTION_MISSING_TARGETS',
      params: { count: plan.errors.length },
    })
  }

  const now = new Date()
  const targetMetaById = new Map<string, { academicYearId: string; gradeLevelId: string; seriesId: string | null }>()
  if (promotedClassroom) {
    targetMetaById.set(promotedClassroom.id, {
      academicYearId: promotedClassroom.academicYearId,
      gradeLevelId: promotedClassroom.gradeLevelId,
      seriesId: promotedClassroom.seriesId,
    })
  }
  if (repeatClassroom) {
    targetMetaById.set(repeatClassroom.id, {
      academicYearId: repeatClassroom.academicYearId,
      gradeLevelId: repeatClassroom.gradeLevelId,
      seriesId: repeatClassroom.seriesId,
    })
  }

  const result = await prisma.$transaction(async (tx) => {
    const feesCache = new Map<string, Awaited<ReturnType<typeof findApplicableFeeStructures>>>()
    const getTargetFees = async (classroomId: string) => {
      let cached = feesCache.get(classroomId)
      if (!cached) {
        const meta = targetMetaById.get(classroomId)!
        cached = await findApplicableFeeStructures(tx, schoolId, meta)
        feesCache.set(classroomId, cached)
      }
      return cached
    }

    const toCloseIds = [
      ...plan.toCreate.map((c) => c.sourceEnrollmentId),
      ...plan.toCloseOnly.map((c) => c.sourceEnrollmentId),
    ]
    if (toCloseIds.length > 0) {
      await tx.enrollment.updateMany({
        where: { schoolId, id: { in: toCloseIds }, status: 'ACTIVE' },
        data: { status: 'COMPLETED', leftAt: now },
      })
    }

    let createdEnrollmentsCount = 0
    let createdFeesCount = 0

    for (const item of plan.toCreate) {
      const createdEnrollment = await tx.enrollment.create({
        data: {
          schoolId,
          studentId: item.studentId,
          classroomId: item.targetClassroomId,
          status: 'ACTIVE',
          isRepeater: item.isRepeater,
          enrolledAt: now,
        },
        select: { id: true },
      })
      createdEnrollmentsCount += 1

      const structures = await getTargetFees(item.targetClassroomId)
      if (structures.length > 0) {
        await createStudentFeesInTx(
          tx,
          structures.map((fs) => ({
            schoolId,
            enrollmentId: createdEnrollment.id,
            feeStructureId: fs.id,
            amountDue: fs.amount,
          })),
        )
        createdFeesCount += structures.length
      }
    }

    return {
      createdEnrollmentsCount,
      closedEnrollmentsCount: toCloseIds.length,
      createdFeesCount,
    }
  })

  await invalidateEvent('ENROLLMENT_CREATED', schoolId)
  if (result.createdFeesCount > 0) {
    await invalidateEvent('STUDENT_FEE_CREATED', schoolId)
  }

  return {
    dryRun: false as const,
    sourceClassroomName: sourceClassroom.name,
    targetAcademicYearName: targetYear.name,
    plan,
    ...result,
  }
}
