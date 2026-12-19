import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/generated/prisma/client'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'

export async function createAttendance(data: Prisma.AttendanceUncheckedCreateInput) {
  try {
    return await prisma.attendance.create({
      data,
      select: { id: true, updatedAt: true },
    })
  } catch (error) {
    if (error instanceof PrismaClientKnownRequestError && error.code === 'P2002') return null
    throw error
  }
}

export async function updateAttendanceIfCurrent(input: {
  id: string
  schoolId: string
  expectedUpdatedAt: Date
  status: Prisma.AttendanceUncheckedCreateInput['status']
  minutesLate: number | null
  note: string | null
  recordedById: string
}) {
  const updatedAt = new Date(Math.max(Date.now(), input.expectedUpdatedAt.getTime() + 1))
  const result = await prisma.attendance.updateMany({
    where: {
      id: input.id,
      schoolId: input.schoolId,
      updatedAt: input.expectedUpdatedAt,
    },
    data: {
      status: input.status,
      minutesLate: input.minutesLate,
      note: input.note,
      recordedById: input.recordedById,
      updatedAt,
    },
  })
  if (result.count !== 1) return null

  return prisma.attendance.findFirstOrThrow({
    where: { id: input.id, schoolId: input.schoolId },
    select: { id: true, updatedAt: true },
  })
}

/**
 * Passe à `justified = true` tous les pointages ABSENT / LATE d'une inscription dans [fromDate, toDate].
 * Appelé dans la transaction d'approbation d'une `AbsenceJustification`.
 */
export async function markAttendancesJustifiedInTx(
  tx: Prisma.TransactionClient,
  input: { schoolId: string; enrollmentId: string; fromDate: Date; toDate: Date },
) {
  const result = await tx.attendance.updateMany({
    where: {
      schoolId: input.schoolId,
      enrollmentId: input.enrollmentId,
      status: { in: ['ABSENT', 'LATE'] },
      date: { gte: input.fromDate, lte: input.toDate },
      justified: false,
    },
    data: { justified: true },
  })
  return result.count
}
