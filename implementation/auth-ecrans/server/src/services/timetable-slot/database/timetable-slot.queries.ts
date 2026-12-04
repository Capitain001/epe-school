import { prisma } from '@/lib/prisma'

export async function getTimetableSlotForAttendance(schoolId: string, slotId: string) {
  return prisma.timetableSlot.findFirst({
    where: { id: slotId, schoolId, deletedAt: null, isActive: true },
    select: { classroomId: true, dayOfWeek: true, teacher: { select: { userId: true, deletedAt: true } } },
  })
}

export async function getTeacherTimetableSlots(schoolId: string, userId: string) {
  return prisma.timetableSlot.findMany({
    where: { schoolId, deletedAt: null, isActive: true, teacher: { userId, deletedAt: null } },
    select: {
      id: true, classroomId: true, dayOfWeek: true, startTime: true, endTime: true,
      classroom: { select: { name: true } },
      subject: { select: { name: true } },
    },
  })
}
