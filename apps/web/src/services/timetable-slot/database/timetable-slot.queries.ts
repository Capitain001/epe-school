import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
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
      id: true, classroomId: true, dayOfWeek: true, periodId: true,
      period: { select: { startTime: true, endTime: true } },
      classroom: { select: { name: true } },
      subject: { select: { name: true } },
    },
  })
}

const timetableSlotSelect = {
  id: true,
  classroomId: true,
  subjectId: true,
  teacherId: true,
  roomId: true,
  periodId: true,
  dayOfWeek: true,
  period: { select: { id: true, label: true, order: true, startTime: true, endTime: true } },
  classroom: { select: { name: true } },
  subject: { select: { name: true } },
  teacher: { select: { user: { select: { firstName: true, lastName: true } } } },
  room: { select: { name: true } },
} as const

/** Emploi du temps de l'école, ou d'une seule classe si `classroomId` est donné. */
export async function getTimetableSlots(schoolId: string, classroomId?: string) {
  'use cache'
  cacheTag(CACHE.TIMETABLE_SLOT(schoolId))
  cacheLife(CACHE.TIMETABLE_SLOT.life)

  return prisma.timetableSlot.findMany({
    where: { schoolId, deletedAt: null, isActive: true, ...(classroomId ? { classroomId } : {}) },
    select: timetableSlotSelect,
    orderBy: [{ dayOfWeek: 'asc' }, { period: { order: 'asc' } }],
  })
}

/** Créneaux actifs d'un enseignant (non caché : sert à refuser son retrait de l'école). */
export async function countTeacherTimetableSlots(schoolId: string, teacherId: string) {
  return prisma.timetableSlot.count({ where: { schoolId, teacherId, deletedAt: null, isActive: true } })
}
