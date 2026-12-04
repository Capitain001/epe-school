import { prisma } from '@/lib/prisma'

export async function getAttendanceByOccurrence(schoolId: string, enrollmentId: string, slotId: string, date: Date) {
  return prisma.attendance.findFirst({
    where: { schoolId, enrollmentId, slotId, date },
    select: { id: true, status: true, minutesLate: true, note: true },
  })
}
