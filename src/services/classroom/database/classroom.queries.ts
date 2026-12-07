import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const classroomSelect = {
  id: true,
  academicYearId: true,
  gradeLevelId: true,
  seriesId: true,
  mainTeacherId: true,
  name: true,
  maxStudents: true,
  gradeLevel: { select: { id: true, name: true } },
  series: { select: { id: true, name: true } },
  _count: { select: { enrollments: true } },
} as const

export async function getClassrooms(schoolId: string, academicYearId?: string) {
  'use cache'
  cacheTag(CACHE.CLASSROOM(schoolId))
  cacheLife(CACHE.CLASSROOM.life)

  return prisma.classroom.findMany({
    where: { schoolId, deletedAt: null, ...(academicYearId ? { academicYearId } : {}) },
    select: classroomSelect,
    orderBy: [{ gradeLevel: { order: 'asc' } }, { name: 'asc' }],
  })
}

export async function getClassroom(classroomId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.CLASSROOM(schoolId, classroomId))
  cacheLife(CACHE.CLASSROOM.life)

  return prisma.classroom.findFirst({
    where: { id: classroomId, schoolId, deletedAt: null },
    select: classroomSelect,
  })
}
