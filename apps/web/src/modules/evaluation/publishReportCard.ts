import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { Prisma } from '@/generated/prisma/client'
import type { ReportCardSnapshotV2 } from '@/lib/pdf/renderReportCardPdf'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { getAttendanceSummaryForReport } from '@/services/attendance/server'
import { findClassCouncilStatus } from '@/services/class-council/server'
import { findCouncilDecisionForReport } from '@/services/council-decision/server'
import { findEnrollmentForReport, getClassroomEnrollmentIdsForReport } from '@/services/enrollment/server'
import { computeSubjectAverage, computeWeightedAverage } from '@/services/grade/policy'
import { getClassroomGradesForReport, getEnrollmentGradesForReport } from '@/services/grade/server'
import { resolveHonor, type HonorThreshold } from '@/services/grading-scale/policy'
import { findApplicableGradingScale } from '@/services/grading-scale/server'
import { REPORT_CARD_SCHEMA_VERSION } from '@/services/report-card/constants'
import { canPublishReportCard, nextReportCardVersion } from '@/services/report-card/policy'
import {
  createPublishedReportCardInTx,
  findExistingReportCardVersions,
} from '@/services/report-card/server'
import { getSchoolHeaderForPdf } from '@/services/school/server'
import { getEnrollmentAppreciationsForReport } from '@/services/subject-appreciation/server'
import { findTermForReport } from '@/services/term/server'
import type { PublishReportCardOutput } from '@/services/report-card/validation'

/**
 * Publie un bulletin figé (`ReportCard` + snapshot JSON versionné `schemaVersion: 2`, T3 D1) :
 * - vérifie que le `ClassCouncil` de la période est clôturé (`isClosed = true`) ;
 * - calcule moyennes par matière, moyenne générale, rang et stats de classe, et synthèse d'assiduité ;
 * - fige l'identité établissement, année, période, élève et classe pour une réimpression autonome ;
 * - incrémente `version` après révocation éventuelle.
 */
export async function publishReportCard(schoolId: string, input: PublishReportCardOutput) {
  const termId = input.termId ?? null

  const enrollment = await findEnrollmentForReport(prisma, input.enrollmentId, schoolId)
  if (!enrollment) {
    throw new AppError({ message: 'Inscription introuvable dans cette école', code: ERROR_CODES.NOT_FOUND })
  }

  const [council, existing, schoolHeader, term, classEnrollmentIds] = await Promise.all([
    termId ? findClassCouncilStatus(prisma, schoolId, { classroomId: enrollment.classroomId, termId }) : Promise.resolve(null),
    findExistingReportCardVersions(prisma, schoolId, enrollment.id, termId),
    getSchoolHeaderForPdf(schoolId),
    termId ? findTermForReport(termId, schoolId) : Promise.resolve(null),
    getClassroomEnrollmentIdsForReport(schoolId, enrollment.classroomId),
  ])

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
  const absentAsZero = input.absentAsZero ?? false

  const periodStart = term ? term.startDate : enrollment.classroom.academicYear.startDate
  const periodEnd = term ? term.endDate : enrollment.classroom.academicYear.endDate
  const allEnrollmentIds = Array.from(new Set([...classEnrollmentIds, enrollment.id]))

  const [grades, appreciations, councilDecision, attendanceSummary, classroomGrades] = await Promise.all([
    getEnrollmentGradesForReport(prisma, schoolId, enrollment.id, termId),
    termId ? getEnrollmentAppreciationsForReport(prisma, schoolId, enrollment.id, termId) : Promise.resolve([]),
    council ? findCouncilDecisionForReport(prisma, schoolId, council.id, enrollment.id) : Promise.resolve(null),
    getAttendanceSummaryForReport(schoolId, enrollment.id, periodStart, periodEnd),
    getClassroomGradesForReport(schoolId, allEnrollmentIds, termId),
  ])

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
      { targetScale, absentAsZero },
    )
    const weightedScore = average !== null ? Math.round(average * cs.coefficient * 100) / 100 : null
    return {
      subjectId: cs.subjectId,
      subjectName: cs.subject.name,
      subjectCode: cs.subject.code,
      coefficient: cs.coefficient,
      average,
      weightedScore,
      appreciation: appreciationBySubject.get(cs.subjectId) ?? null,
    }
  })

  const generalAverage = computeWeightedAverage(subjectLines)
  const totalCoefficients = subjectLines.reduce((sum, s) => sum + (s.average !== null ? s.coefficient : 0), 0)
  const honor = resolveHonor(generalAverage, honors)
  const version = nextReportCardVersion(existing.map((r) => r.version))

  // Statistiques et classement de la classe (moyennes par élève actif)
  const gradesByEnrollment = new Map<string, typeof classroomGrades>()
  for (const g of classroomGrades) {
    const list = gradesByEnrollment.get(g.enrollmentId) ?? []
    list.push(g)
    gradesByEnrollment.set(g.enrollmentId, list)
  }

  const classAverages: number[] = []
  for (const eId of allEnrollmentIds) {
    const eGrades = gradesByEnrollment.get(eId) ?? []
    const bySubj = new Map<string, typeof eGrades>()
    for (const g of eGrades) {
      const list = bySubj.get(g.evaluation.subjectId) ?? []
      list.push(g)
      bySubj.set(g.evaluation.subjectId, list)
    }
    const lines = enrollment.classroom.classSubjects.map((cs) => ({
      coefficient: cs.coefficient,
      average: computeSubjectAverage(
        (bySubj.get(cs.subjectId) ?? []).map((g) => ({
          status: g.status,
          score: g.score,
          maxScore: g.evaluation.maxScore,
          coefficient: g.evaluation.coefficient,
        })),
        { targetScale, absentAsZero },
      ),
    }))
    const avg = computeWeightedAverage(lines)
    if (avg !== null) classAverages.push(avg)
  }

  const classAverage =
    classAverages.length > 0
      ? Math.round((classAverages.reduce((a, b) => a + b, 0) / classAverages.length) * 100) / 100
      : null
  const minAverage = classAverages.length > 0 ? Math.min(...classAverages) : null
  const maxAverage = classAverages.length > 0 ? Math.max(...classAverages) : null
  const rank =
    generalAverage !== null
      ? classAverages.filter((avg) => avg > generalAverage).length + 1
      : null

  const mainTeacherUser = enrollment.classroom.mainTeacher?.user
  const mainTeacherName = mainTeacherUser ? `${mainTeacherUser.firstName} ${mainTeacherUser.lastName}`.trim() : null

  const snapshot: ReportCardSnapshotV2 = {
    schemaVersion: REPORT_CARD_SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    school: {
      name: schoolHeader?.name ?? 'Établissement scolaire',
      address: schoolHeader?.address ?? null,
      phone: schoolHeader?.phone ?? null,
      country: schoolHeader?.country ?? null,
      logoPath: schoolHeader?.logo ?? null,
    },
    academicYear: {
      id: enrollment.classroom.academicYear.id,
      name: enrollment.classroom.academicYear.name,
    },
    term: term
      ? {
          id: term.id,
          name: term.name,
          startDate: term.startDate.toISOString(),
          endDate: term.endDate.toISOString(),
        }
      : null,
    student: {
      id: enrollment.student.id,
      matricule: enrollment.student.matricule,
      firstName: enrollment.student.user.firstName,
      lastName: enrollment.student.user.lastName,
      sex: enrollment.student.user.sex,
      dateOfBirth: enrollment.student.user.dateOfBirth ? enrollment.student.user.dateOfBirth.toISOString() : null,
      birthPlace: enrollment.student.user.birthPlace,
    },
    classroom: {
      id: enrollment.classroom.id,
      name: enrollment.classroom.name,
      gradeLevel: enrollment.classroom.gradeLevel.name,
      series: enrollment.classroom.series?.name ?? null,
      mainTeacherName,
    },
    scale: { maxScore: targetScale, passMark: scale?.passMark ?? targetScale / 2 },
    subjects: subjectLines,
    generalAverage,
    totalCoefficients,
    honor,
    councilDecision: councilDecision
      ? { distinction: councilDecision.distinction, appreciation: councilDecision.appreciation }
      : null,
    classStats: {
      studentCount: allEnrollmentIds.length,
      classAverage,
      minAverage,
      maxAverage,
      rank,
    },
    attendanceSummary,
  }

  const created = await prisma.$transaction((tx) =>
    createPublishedReportCardInTx(tx, {
      schoolId,
      enrollmentId: enrollment.id,
      termId,
      version,
      data: snapshot as unknown as Prisma.InputJsonValue,
    }),
  )

  await invalidateEvent('REPORT_CARD_PUBLISHED', schoolId)
  return created
}
