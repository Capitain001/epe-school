import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const classSubjectSelect = {
  id: true,
  classroomId: true,
  subjectId: true,
  teacherId: true,
  coefficient: true,
  hoursPerWeek: true,
  subject: { select: { id: true, name: true, code: true } },
} as const

export async function getClassSubjects(schoolId: string, classroomId: string) {
  'use cache'
  cacheTag(CACHE.CLASS_SUBJECT(schoolId))
  cacheLife(CACHE.CLASS_SUBJECT.life)

  return prisma.classSubject.findMany({
    where: { schoolId, classroomId },
    select: classSubjectSelect,
    orderBy: { subject: { name: 'asc' } },
  })
}

export async function getClassSubject(classSubjectId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.CLASS_SUBJECT(schoolId, classSubjectId))
  cacheLife(CACHE.CLASS_SUBJECT.life)

  return prisma.classSubject.findFirst({
    where: { id: classSubjectId, schoolId },
    select: classSubjectSelect,
  })
}
