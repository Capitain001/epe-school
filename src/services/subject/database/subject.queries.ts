import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const subjectSelect = {
  id: true,
  name: true,
  code: true,
  isOptional: true,
} as const

export async function getSubjects(schoolId: string) {
  'use cache'
  cacheTag(CACHE.SUBJECT(schoolId))
  cacheLife(CACHE.SUBJECT.life)

  return prisma.subject.findMany({
    where: { schoolId },
    select: subjectSelect,
    orderBy: { name: 'asc' },
  })
}

export async function getSubject(subjectId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.SUBJECT(schoolId, subjectId))
  cacheLife(CACHE.SUBJECT.life)

  return prisma.subject.findFirst({
    where: { id: subjectId, schoolId },
    select: subjectSelect,
  })
}
