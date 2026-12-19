import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

const guardianStudentSelect = {
  id: true,
  guardianId: true,
  studentId: true,
  relationship: true,
  isPrimary: true,
  isFinancialResponsible: true,
  canPickUp: true,
  hasLegalCustody: true,
  guardian: {
    select: {
      id: true,
      occupation: true,
      user: { select: { id: true, firstName: true, lastName: true } },
    },
  },
  student: {
    select: {
      id: true,
      matricule: true,
      user: { select: { firstName: true, lastName: true } },
    },
  },
} as const

export async function getGuardianStudents(schoolId: string, studentId?: string) {
  'use cache'
  cacheTag(CACHE.GUARDIAN_STUDENT(schoolId))
  cacheLife(CACHE.GUARDIAN_STUDENT.life)

  return prisma.guardianStudent.findMany({
    where: {
      student: { schoolId, deletedAt: null },
      guardian: { user: { deletedAt: null } },
      ...(studentId ? { studentId } : {}),
    },
    select: guardianStudentSelect,
    orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
  })
}
