import type { Prisma } from '@/generated/prisma/client'
import { tryConstraint } from '@/utils/server/prisma'
import type { CreateStudentExitOutput } from '../validation'

const studentExitMutationSelect = {
  id: true,
  studentId: true,
  reason: true,
  exitDate: true,
  destinationSchool: true,
  note: true,
} as const

/** Création transactionnelle (orchestrée par `modules/admission/recordStudentExit`). */
export async function createStudentExitRecord(
  tx: Prisma.TransactionClient,
  data: CreateStudentExitOutput & { schoolId: string; recordedById: string },
) {
  return tryConstraint(tx.studentExit.create({ data, select: studentExitMutationSelect }))
}
