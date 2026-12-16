import { prisma } from '@/lib/prisma'
import { invalidateEvent } from '@/cache/server/graph'
import type { Prisma, StudentStatus } from '@/generated/prisma/client'
import { tryConstraint } from '@/utils/server/prisma'

/** Ouvre le dossier élève d'une personne existante. L'appelant invalide le cache après le commit. */
export async function createStudentRecord(
  tx: Prisma.TransactionClient,
  data: { userId: string; schoolId: string; matricule: string },
) {
  return tryConstraint(tx.student.create({ data, select: { id: true } }))
}

/** Met à jour le dossier (pas l'identité) et rend la personne concernée. L'appelant invalide le cache après le commit. */
export async function updateStudentRecord(
  tx: Prisma.TransactionClient,
  studentId: string,
  schoolId: string,
  data: { status?: StudentStatus },
) {
  return tryConstraint(
    tx.student.update({
      where: { id: studentId, schoolId, deletedAt: null },
      data,
      select: { userId: true },
    }),
  )
}

export async function removeStudent(studentId: string, schoolId: string) {
  await tryConstraint(
    prisma.student.update({
      where: { id: studentId, schoolId, deletedAt: null },
      data: { deletedAt: new Date() },
      select: { id: true },
    }),
  )

  await invalidateEvent('STUDENT_REMOVED', schoolId, studentId)
  return { id: studentId }
}
