import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const lessonLogSelect = {
  id: true,
  slotId: true,
  date: true,
  content: true,
  homework: true,
  dueDate: true,
  authorId: true,
  createdAt: true,
  slot: {
    select: {
      id: true,
      classroom: { select: { id: true, name: true } },
      subject: { select: { id: true, name: true } },
      period: { select: { label: true, startTime: true, endTime: true } },
    },
  },
  author: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
} as const

export async function getLessonLogs(schoolId: string, classroomId?: string) {
  'use cache'
  cacheTag(CACHE.LESSON_LOG(schoolId))
  cacheLife(CACHE.LESSON_LOG.life)

  return prisma.lessonLog.findMany({
    where: {
      schoolId,
      ...(classroomId ? { slot: { classroomId } } : {}),
    },
    select: lessonLogSelect,
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
  })
}
