import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const studentExitSelect = {
  id: true,
  studentId: true,
  reason: true,
  exitDate: true,
  destinationSchool: true,
  note: true,
  recordedById: true,
  createdAt: true,
  student: {
    select: {
      id: true,
      matricule: true,
      status: true,
      user: { select: { firstName: true, lastName: true } },
    },
  },
  recordedBy: { select: { id: true, firstName: true, lastName: true } },
} as const

export async function getStudentExits(schoolId: string, studentId?: string) {
  'use cache'
  cacheTag(CACHE.STUDENT_EXIT(schoolId))
  cacheLife(CACHE.STUDENT_EXIT.life)

  return prisma.studentExit.findMany({
    where: { schoolId, ...(studentId ? { studentId } : {}) },
    select: studentExitSelect,
    orderBy: [{ exitDate: 'desc' }, { createdAt: 'desc' }],
  })
}
