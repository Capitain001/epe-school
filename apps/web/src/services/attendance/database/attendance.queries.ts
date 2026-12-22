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

/** Synthèse des absences / retards d'une inscription sur une période (snapshot bulletin T3). */
export async function getAttendanceSummaryForReport(
  schoolId: string,
  enrollmentId: string,
  fromDate: Date,
  toDate: Date,
) {
  const rows = await prisma.attendance.findMany({
    where: {
      schoolId,
      enrollmentId,
      date: { gte: fromDate, lte: toDate },
      status: { in: ['ABSENT', 'LATE'] },
    },
    select: { status: true, justified: true },
  })

  let absentCount = 0
  let lateCount = 0
  let justifiedCount = 0
  for (const row of rows) {
    if (row.status === 'ABSENT') absentCount += 1
    else if (row.status === 'LATE') lateCount += 1
    if (row.justified) justifiedCount += 1
  }
  return { absentCount, lateCount, justifiedCount }
}
