import { prisma } from '@/lib/prisma'

export async function getAttendanceByOccurrence(schoolId: string, enrollmentId: string, slotId: string, date: Date) {
  return prisma.attendance.findFirst({
    where: { schoolId, enrollmentId, slotId, date },
    select: { id: true, status: true, minutesLate: true, note: true, updatedAt: true },
  })
}

export async function getAttendanceForRosterDate(
  schoolId: string,
  enrollmentIds: string[],
  slotIds: string[],
  date: string,
) {
  if (enrollmentIds.length === 0 || slotIds.length === 0) return []

  return prisma.attendance.findMany({
    where: {
      schoolId,
      enrollmentId: { in: enrollmentIds },
      slotId: { in: slotIds },
      date: new Date(`${date}T00:00:00.000Z`),
    },
    select: {
      id: true,
      enrollmentId: true,
      slotId: true,
      date: true,
      status: true,
      minutesLate: true,
      note: true,
      updatedAt: true,
    },
  })
}
