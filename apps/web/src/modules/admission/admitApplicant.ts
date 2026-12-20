import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { canAdmitApplicant } from '@/services/applicant/policy'
import { findApplicantForDecision, markApplicantAdmittedInTx } from '@/services/applicant/server'
import { getClassroomPlacementInfo } from '@/services/classroom/server'
import { createEnrollmentInTx } from '@/services/enrollment/server'
import { findApplicableFeeStructures } from '@/services/fee-structure/server'
import { createStudentFeesInTx } from '@/services/student-fee/server'
import { matriculePrefix, nextMatricule } from '@/services/student/policy'
import { createStudentRecord, getLastMatricule } from '@/services/student/server'
import { createPerson } from '@/services/user/server'
import type { AdmitApplicantOutput } from '@/services/applicant/validation'

const MATRICULE_ATTEMPTS = 5

/**
 * Admission atomique d'un candidat : en UNE transaction, crée la personne (`User`),
 * le dossier élève (`Student` + matricule), l'inscription (`Enrollment`), les frais
 * applicables (`StudentFee`) et lie le candidat (`status = ADMITTED`, `studentId`).
 */
export async function admitApplicant(schoolId: string, input: AdmitApplicantOutput) {
  // Contrôles en lecture AVANT la transaction (PGlite = une seule connexion).
  const applicant = await findApplicantForDecision(prisma, input.applicantId, schoolId)
  if (!applicant) {
    throw new AppError({ message: 'Candidat introuvable dans cette école', code: ERROR_CODES.NOT_FOUND, reason: 'APPLICANT_NOT_FOUND' })
  }

  const verdict = canAdmitApplicant(applicant.status)
  if (!verdict.ok) {
    throw new AppError({ message: verdict.reason, code: ERROR_CODES.CONFLICT })
  }

  const classroom = await getClassroomPlacementInfo(input.classroomId, schoolId)
  if (!classroom) {
    throw new AppError({ message: 'Classe introuvable dans cette école', code: ERROR_CODES.NOT_FOUND, reason: 'CLASSROOM_NOT_FOUND' })
  }
  if (classroom.academicYearId !== applicant.academicYearId) {
    throw new AppError({
      message: 'La classe choisie n’appartient pas à l’année scolaire de la candidature',
      code: ERROR_CODES.BAD_REQUEST,
      reason: 'ADMISSION_CLASSROOM_YEAR_MISMATCH',
    })
  }

  const year = new Date().getFullYear()
  for (let attempt = 1; ; attempt++) {
    const matricule = nextMatricule(year, await getLastMatricule(schoolId, matriculePrefix(year)))
    try {
      const result = await prisma.$transaction(async (tx) => {
        const fresh = await findApplicantForDecision(tx, input.applicantId, schoolId)
        if (!fresh) {
          throw new AppError({ message: 'Candidat introuvable dans cette école', code: ERROR_CODES.NOT_FOUND, reason: 'APPLICANT_NOT_FOUND' })
        }
        const freshVerdict = canAdmitApplicant(fresh.status)
        if (!freshVerdict.ok) {
          throw new AppError({ message: freshVerdict.reason, code: ERROR_CODES.CONFLICT })
        }

        const person = await createPerson(tx, {
          firstName: fresh.firstName,
          lastName: fresh.lastName,
          sex: fresh.sex,
          dateOfBirth: fresh.dateOfBirth,
        })
        const student = await createStudentRecord(tx, { userId: person.id, schoolId, matricule })
        const { enrollment } = await createEnrollmentInTx(tx, {
          schoolId,
          studentId: student.id,
          classroomId: classroom.id,
          isRepeater: input.isRepeater ?? false,
        })
        const feeStructures = await findApplicableFeeStructures(tx, schoolId, {
          academicYearId: classroom.academicYearId,
          gradeLevelId: classroom.gradeLevelId,
          seriesId: classroom.seriesId,
        })
        const studentFees = await createStudentFeesInTx(
          tx,
          feeStructures.map((fs) => ({
            schoolId,
            enrollmentId: enrollment.id,
            feeStructureId: fs.id,
            amountDue: fs.amount,
          })),
        )
        const updatedApplicant = await markApplicantAdmittedInTx(
          tx,
          fresh.id,
          schoolId,
          student.id,
          input.decisionNote,
        )

        return {
          applicant: updatedApplicant,
          studentId: student.id,
          matricule,
          enrollmentId: enrollment.id,
          feesCreatedCount: studentFees.length,
        }
      })

      await invalidateEvent('APPLICANT_ADMITTED', schoolId, input.applicantId)
      return result
    } catch (error) {
      const isConflict = error instanceof AppError && error.code === ERROR_CODES.CONFLICT
      if (!isConflict || attempt >= MATRICULE_ATTEMPTS) throw error
    }
  }
}
