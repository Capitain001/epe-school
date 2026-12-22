import 'server-only'
import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { findStudentRecord } from '@/services/student/server'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import type { RawStudentProfileInfo } from './policy'
import type { UpsertStudentProfileDetailsOutput } from './validation'

/** Lit les informations complémentaires d'un élève (non caché : filtré ensuite selon les permissions de l'appelant). */
export async function findStudentInfoRecord(studentId: string, schoolId: string): Promise<RawStudentProfileInfo | null> {
  const row = await prisma.studentInfo.findFirst({
    where: { studentId, schoolId },
    select: {
      nationalId: true,
      previousSchoolName: true,
      previousLevel: true,
      previousAverage: true,
      medicalInfo: true,
      confidentialNotes: true,
      documentChecklist: true,
    },
  })
  if (!row) return null
  return {
    ...row,
    previousAverage: row.previousAverage !== null ? Number(row.previousAverage) : null,
  }
}

/** Crée ou met à jour `StudentInfo` pour un élève de l'école. */
export async function upsertStudentInfoDetails(
  schoolId: string,
  input: UpsertStudentProfileDetailsOutput,
): Promise<RawStudentProfileInfo> {
  const student = await findStudentRecord(prisma, input.studentId, schoolId)
  if (!student) {
    throw new AppError({
      message: 'Élève introuvable dans cette école.',
      code: ERROR_CODES.NOT_FOUND,
      reason: 'STUDENT_NOT_FOUND',
    })
  }

  const updateData: Prisma.StudentInfoUncheckedUpdateInput = {}
  if (input.nationalId !== undefined) updateData.nationalId = input.nationalId || null
  if (input.previousSchoolName !== undefined) updateData.previousSchoolName = input.previousSchoolName || null
  if (input.previousLevel !== undefined) updateData.previousLevel = input.previousLevel || null
  if (input.previousAverage !== undefined) updateData.previousAverage = input.previousAverage
  if (input.documentChecklist !== undefined) {
    updateData.documentChecklist = input.documentChecklist as Prisma.InputJsonValue
  }
  if (input.medicalInfo !== undefined) {
    updateData.medicalInfo = input.medicalInfo === null ? Prisma.DbNull : (input.medicalInfo as Prisma.InputJsonValue)
  }
  if (input.confidentialNotes !== undefined) {
    updateData.confidentialNotes = input.confidentialNotes || null
  }

  const saved = await tryConstraint(
    prisma.studentInfo.upsert({
      where: { studentId: input.studentId },
      create: {
        schoolId,
        studentId: input.studentId,
        nationalId: input.nationalId || null,
        previousSchoolName: input.previousSchoolName || null,
        previousLevel: input.previousLevel || null,
        previousAverage: input.previousAverage ?? null,
        ...(input.documentChecklist !== undefined
          ? { documentChecklist: input.documentChecklist as Prisma.InputJsonValue }
          : {}),
        ...(input.medicalInfo !== undefined && input.medicalInfo !== null
          ? { medicalInfo: input.medicalInfo as Prisma.InputJsonValue }
          : {}),
        confidentialNotes: input.confidentialNotes || null,
      },
      update: updateData,
      select: {
        nationalId: true,
        previousSchoolName: true,
        previousLevel: true,
        previousAverage: true,
        medicalInfo: true,
        confidentialNotes: true,
        documentChecklist: true,
      },
    }),
  )

  await invalidateEvent('STUDENT_INFO_UPDATED', schoolId, input.studentId)
  return {
    ...saved,
    previousAverage: saved.previousAverage !== null ? Number(saved.previousAverage) : null,
  }
}

/** Crée ou met à jour l'identifiant national dans `StudentInfo` (1-1 avec `Student`, transactionnel). */
export async function upsertStudentNationalIdInTx(
  tx: Prisma.TransactionClient,
  data: { schoolId: string; studentId: string; nationalId: string },
) {
  return tryConstraint(
    tx.studentInfo.upsert({
      where: { studentId: data.studentId },
      create: {
        schoolId: data.schoolId,
        studentId: data.studentId,
        nationalId: data.nationalId,
      },
      update: {
        nationalId: data.nationalId,
      },
      select: { id: true, studentId: true, nationalId: true },
    }),
  )
}
