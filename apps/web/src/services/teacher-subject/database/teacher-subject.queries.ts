import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const teacherSubjectSelect = {
  id: true,
  teacherId: true,
  subjectId: true,
  subject: { select: { id: true, name: true, code: true } },
  teacher: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
} as const

export async function getTeacherSubjects(schoolId: string, teacherId?: string) {
  'use cache'
  cacheTag(CACHE.TEACHER_SUBJECT(schoolId))
  cacheLife(CACHE.TEACHER_SUBJECT.life)

  return prisma.teacherSubject.findMany({
    where: { schoolId, ...(teacherId ? { teacherId } : {}), teacher: { deletedAt: null } },
    select: teacherSubjectSelect,
    orderBy: [{ subject: { name: 'asc' } }],
  })
}
