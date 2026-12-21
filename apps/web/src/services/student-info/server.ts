import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { tryConstraint } from '@/utils/server/prisma'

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
