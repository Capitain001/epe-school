import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/generated/prisma/client'

export async function upsertAttendance(data: Prisma.AttendanceUncheckedCreateInput) {
  const { enrollmentId, slotId, date, schoolId, status, minutesLate, note, recordedById } = data
  return prisma.attendance.upsert({
    where: { enrollmentId_slotId_date: { enrollmentId, slotId, date }, schoolId },
    create: data,
    update: { status, minutesLate, note, recordedById },
    select: { id: true },
  })
}
