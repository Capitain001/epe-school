import { ERROR_CODES } from '@/config'
import { invalidateEvent } from '@/cache/server/graph'
import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { findStudentRecord } from '@/services/student/server'
import { AppError } from '@/utils/server/error'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateGuardianStudentOutput, UpdateGuardianStudentDataOutput } from '../validation'

const guardianStudentSelect = {
  id: true,
  guardianId: true,
  studentId: true,
  relationship: true,
  isPrimary: true,
  isFinancialResponsible: true,
  canPickUp: true,
  hasLegalCustody: true,
  livesWith: true,
  emergencyOrder: true,
} as const

/** Création transactionnelle (orchestrée par `modules/guardian`). L'appelant invalide le cache après commit. */
export async function createGuardianStudentRecord(
  tx: Prisma.TransactionClient,
  data: CreateGuardianStudentOutput,
) {
  return tryConstraint(tx.guardianStudent.create({ data, select: guardianStudentSelect }))
}

export async function createGuardianStudent(schoolId: string, data: CreateGuardianStudentOutput) {
  const student = await findStudentRecord(prisma, data.studentId, schoolId)
  if (!student) {
    throw new AppError({ message: 'Élève introuvable dans cette école', code: ERROR_CODES.NOT_FOUND, reason: 'STUDENT_NOT_FOUND' })
  }

  const link = await tryConstraint(
    prisma.guardianStudent.create({ data, select: guardianStudentSelect }),
  )

  await invalidateEvent('GUARDIAN_STUDENT_CREATED', schoolId)
  return link
}

export async function updateGuardianStudent(
  guardianStudentId: string,
  schoolId: string,
  data: UpdateGuardianStudentDataOutput,
) {
  const existing = await prisma.guardianStudent.findFirst({
    where: { id: guardianStudentId, student: { schoolId, deletedAt: null } },
    select: { id: true },
  })
  if (!existing) {
    throw new AppError({ message: 'Lien tuteur-élève introuvable dans cette école', code: ERROR_CODES.NOT_FOUND, reason: 'GUARDIAN_LINK_NOT_FOUND' })
  }

  const link = await tryConstraint(
    prisma.guardianStudent.update({
      where: { id: guardianStudentId },
      data,
      select: guardianStudentSelect,
    }),
  )

  await invalidateEvent('GUARDIAN_STUDENT_UPDATED', schoolId, guardianStudentId)
  return link
}

export async function deleteGuardianStudent(guardianStudentId: string, schoolId: string) {
  const existing = await prisma.guardianStudent.findFirst({
    where: { id: guardianStudentId, student: { schoolId, deletedAt: null } },
    select: { id: true },
  })
  if (!existing) {
    throw new AppError({ message: 'Lien tuteur-élève introuvable dans cette école', code: ERROR_CODES.NOT_FOUND, reason: 'GUARDIAN_LINK_NOT_FOUND' })
  }

  await tryConstraint(
    prisma.guardianStudent.delete({ where: { id: guardianStudentId }, select: { id: true } }),
  )

  await invalidateEvent('GUARDIAN_STUDENT_DELETED', schoolId, guardianStudentId)
  return { id: guardianStudentId }
}
