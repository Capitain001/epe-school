import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const slotExceptionSelect = {
  id: true,
  slotId: true,
  date: true,
  kind: true,
  substituteTeacherId: true,
  roomId: true,
  periodId: true,
  reason: true,
  createdAt: true,
  slot: {
    select: {
      id: true,
      dayOfWeek: true,
      classroom: { select: { id: true, name: true } },
      subject: { select: { id: true, name: true } },
      period: { select: { label: true, startTime: true, endTime: true } },
    },
  },
  substituteTeacher: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
  room: { select: { id: true, name: true } },
  period: { select: { id: true, label: true, startTime: true, endTime: true } },
} as const

export async function getSlotExceptions(schoolId: string, classroomId?: string) {
  'use cache'
  cacheTag(CACHE.SLOT_EXCEPTION(schoolId))
  cacheLife(CACHE.SLOT_EXCEPTION.life)

  return prisma.slotException.findMany({
    where: {
      schoolId,
      ...(classroomId ? { slot: { classroomId } } : {}),
    },
    select: slotExceptionSelect,
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
  })
}
