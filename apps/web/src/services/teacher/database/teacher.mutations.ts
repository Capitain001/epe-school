import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import type { EmploymentType, Prisma } from '@/generated/prisma/client'
import { tryConstraint } from '@/utils/server/prisma'
import type { UpdateTeacherDataOutput } from '../validation'

type TeacherDetails = {
  hireDate?: Date | null
  employmentType?: EmploymentType | null
}

/** Crée ou réactive la fiche enseignant d'un compte. L'appelant invalide le cache après le commit. */
export async function activateTeacher(
  tx: Prisma.TransactionClient,
  userId: string,
  schoolId: string,
  details?: TeacherDetails,
) {
  const fields = {
    ...(details?.hireDate !== undefined ? { hireDate: details.hireDate } : {}),
    ...(details?.employmentType !== undefined ? { employmentType: details.employmentType } : {}),
  }
  return tx.teacher.upsert({
    where: { userId_schoolId: { userId, schoolId } },
    create: { userId, schoolId, ...fields },
    update: { deletedAt: null, ...fields },
    select: { id: true },
  })
}

export async function updateTeacher(teacherId: string, schoolId: string, data: UpdateTeacherDataOutput) {
  const teacher = await tryConstraint(
    prisma.teacher.update({
      where: { id: teacherId, schoolId, deletedAt: null },
      data,
      select: { id: true, hireDate: true, employmentType: true },
    }),
  )

  await invalidateEvent('TEACHER_UPDATED', schoolId, teacherId)
  return teacher
}

/** Soft delete. L'appelant invalide le cache après le commit. */
export async function removeTeacherRecord(tx: Prisma.TransactionClient, teacherId: string, schoolId: string) {
  return tryConstraint(
    tx.teacher.update({
      where: { id: teacherId, schoolId, deletedAt: null },
      data: { deletedAt: new Date() },
      select: { id: true, userId: true },
    }),
  )
}
