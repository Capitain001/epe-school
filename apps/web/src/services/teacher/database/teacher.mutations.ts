import type { Prisma } from '@/generated/prisma/client'
import { tryConstraint } from '@/utils/server/prisma'

/** Crée ou réactive la fiche enseignant d'un compte. L'appelant invalide le cache après le commit. */
export async function activateTeacher(tx: Prisma.TransactionClient, userId: string, schoolId: string) {
  return tx.teacher.upsert({
    where: { userId_schoolId: { userId, schoolId } },
    create: { userId, schoolId },
    update: { deletedAt: null },
    select: { id: true },
  })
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
