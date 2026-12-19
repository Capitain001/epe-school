import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { findClassCouncilStatus } from '@/services/class-council/server'
import { findCouncilDecisionForReport } from '@/services/council-decision/server'
import { findEnrollmentForReport } from '@/services/enrollment/server'
import { computeSubjectAverage, computeWeightedAverage } from '@/services/grade/policy'
import { getEnrollmentGradesForReport } from '@/services/grade/server'
import { resolveHonor, type HonorThreshold } from '@/services/grading-scale/policy'
import { findApplicableGradingScale } from '@/services/grading-scale/server'
import { REPORT_CARD_SCHEMA_VERSION } from '@/services/report-card/constants'
import { canPublishReportCard, nextReportCardVersion } from '@/services/report-card/policy'
import {
  createPublishedReportCardInTx,
  findExistingReportCardVersions,
} from '@/services/report-card/server'
import { getEnrollmentAppreciationsForReport } from '@/services/subject-appreciation/server'
import type { PublishReportCardOutput } from '@/services/report-card/validation'

/**
 * Publie un bulletin figé (`ReportCard` + snapshot JSON versionné `schemaVersion: 1`) :
 * - vérifie que le `ClassCouncil` de la période est clôturé (`isClosed = true`) ;
 * - calcule les moyennes par matière et la moyenne générale à la volée ;
 * - résout la mention depuis `GradingScale`, les appréciations et la décision du conseil ;
 * - incrémente `version` après révocation éventuelle.
 */
export async function publishReportCard(schoolId: string, input: PublishReportCardOutput) {
  const termId = input.termId ?? null

  const enrollment = await findEnrollmentForReport(prisma, input.enrollmentId, schoolId)
  if (!enrollment) {
    throw new AppError({ message: 'Inscription introuvable dans cette école', code: ERROR_CODES.NOT_FOUND })
  }

  const council = termId
    ? await findClassCouncilStatus(prisma, schoolId, { classroomId: enrollment.classroomId, termId })
    : null
  const existing = await findExistingReportCardVersions(prisma, schoolId, enrollment.id, termId)

  const verdict = canPublishReportCard({
    isAnnual: termId === null,
    councilClosed: council?.isClosed === true,
    hasPublishedVersion: existing.some((r) => r.status === 'PUBLISHED'),
  })
  if (!verdict.ok) {
    throw new AppError({ message: verdict.reason, code: ERROR_CODES.CONFLICT })
  }

  const scale = await findApplicableGradingScale(prisma, schoolId, enrollment.classroom.gradeLevel.cycleId)
  const targetScale = scale?.maxScore ?? 20
  const honors = (scale?.honors as HonorThreshold[] | undefined) ?? []

  const grades = await getEnrollmentGradesForReport(prisma, schoolId, enrollment.id, termId)
  const appreciations = termId
    ? await getEnrollmentAppreciationsForReport(prisma, schoolId, enrollment.id, termId)
    : []
  const councilDecision = council
    ? await findCouncilDecisionForReport(prisma, schoolId, council.id, enrollment.id)
    : null

  const appreciationBySubject = new Map(appreciations.map((a) => [a.subjectId, a.text]))
  const gradesBySubject = new Map<string, typeof grades>()
  for (const g of grades) {
    const list = gradesBySubject.get(g.evaluation.subjectId) ?? []
    list.push(g)
    gradesBySubject.set(g.evaluation.subjectId, list)
  }

  const subjectLines = enrollment.classroom.classSubjects.map((cs) => {
    const subjectGrades = gradesBySubject.get(cs.subjectId) ?? []
    const average = computeSubjectAverage(
      subjectGrades.map((g) => ({
        status: g.status,
        score: g.score,
        maxScore: g.evaluation.maxScore,
        coefficient: g.evaluation.coefficient,
      })),
      { targetScale, absentAsZero: input.absentAsZero ?? false },
    )
    return {
      subjectId: cs.subjectId,
      subjectName: cs.subject.name,
      subjectCode: cs.subject.code,
      coefficient: cs.coefficient,
      average,
      appreciation: appreciationBySubject.get(cs.subjectId) ?? null,
    }
  })

  const generalAverage = computeWeightedAverage(subjectLines)
  const honor = resolveHonor(generalAverage, honors)
  const version = nextReportCardVersion(existing.map((r) => r.version))

  const snapshot = {
    schemaVersion: REPORT_CARD_SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    student: {
      id: enrollment.student.id,
      matricule: enrollment.student.matricule,
      firstName: enrollment.student.user.firstName,
      lastName: enrollment.student.user.lastName,
    },
    classroom: {
      id: enrollment.classroom.id,
      name: enrollment.classroom.name,
      gradeLevel: enrollment.classroom.gradeLevel.name,
    },
    scale: { maxScore: targetScale, passMark: scale?.passMark ?? targetScale / 2 },
    subjects: subjectLines,
    generalAverage,
    honor,
    councilDecision: councilDecision
      ? { distinction: councilDecision.distinction, appreciation: councilDecision.appreciation }
      : null,
  }

  const created = await prisma.$transaction((tx) =>
    createPublishedReportCardInTx(tx, {
      schoolId,
      enrollmentId: enrollment.id,
      termId,
      version,
      data: snapshot as Prisma.InputJsonValue,
    }),
  )

  await invalidateEvent('REPORT_CARD_PUBLISHED', schoolId)
  return created
}
