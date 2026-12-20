import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { prisma } from '@/lib/prisma'
import { AppError } from '@/utils/server/error'
import { closeActiveEnrollmentsInTx } from '@/services/enrollment/server'
import { exitReasonToEnrollmentStatus, exitReasonToStudentStatus } from '@/services/student-exit/policy'
import { createStudentExitRecord } from '@/services/student-exit/server'
import { findStudentRecord, updateStudentRecord } from '@/services/student/server'
import type { CreateStudentExitOutput } from '@/services/student-exit/validation'

/**
 * Enregistre la sortie d'un élève en UNE transaction :
 * 1. crée la ligne `StudentExit` ;
 * 2. clôture toutes les inscriptions actives (`leftAt` = `exitDate`, statut dérivé du motif) ;
 * 3. met à jour `Student.status` selon le motif.
 */
export async function recordStudentExit(
  schoolId: string,
  recordedById: string,
  input: CreateStudentExitOutput,
) {
  const existing = await findStudentRecord(prisma, input.studentId, schoolId)
  if (!existing) {
    throw new AppError({ message: 'Élève introuvable dans cette école', code: ERROR_CODES.NOT_FOUND, reason: 'STUDENT_NOT_FOUND' })
  }

  const studentStatus = exitReasonToStudentStatus(input.reason)
  const enrollmentStatus = exitReasonToEnrollmentStatus(input.reason)

  const result = await prisma.$transaction(async (tx) => {
    const exit = await createStudentExitRecord(tx, { ...input, schoolId, recordedById })
    const closedEnrollments = await closeActiveEnrollmentsInTx(
      tx,
      schoolId,
      input.studentId,
      enrollmentStatus,
      input.exitDate,
    )
    await updateStudentRecord(tx, input.studentId, schoolId, { status: studentStatus })
    return {
      exit,
      studentStatus,
      closedEnrollmentsCount: closedEnrollments.length,
    }
  })

  await invalidateEvent('STUDENT_EXIT_RECORDED', schoolId, input.studentId)
  return result
}
