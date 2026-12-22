import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

function buildGuardianStudentSelect(schoolId: string) {
  return {
    id: true,
    guardianId: true,
    studentId: true,
    relationship: true,
    isPrimary: true,
    isFinancialResponsible: true,
    canPickUp: true,
    hasLegalCustody: true,
    livesWith: true,
    emergencyOrder: true,
    guardian: {
      select: {
        id: true,
        occupation: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            contacts: {
              where: { schoolId },
              select: { phone: true },
              take: 1,
            },
          },
        },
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
}

export async function getGuardianStudents(schoolId: string, studentId?: string) {
  'use cache'
  cacheTag(CACHE.GUARDIAN_STUDENT(schoolId))
  cacheLife(CACHE.GUARDIAN_STUDENT.life)

  const rows = await prisma.guardianStudent.findMany({
    where: {
      student: { schoolId, deletedAt: null },
      guardian: { user: { deletedAt: null } },
      ...(studentId ? { studentId } : {}),
    },
    select: buildGuardianStudentSelect(schoolId),
    orderBy: [{ isPrimary: 'desc' }, { emergencyOrder: 'asc' }, { createdAt: 'asc' }],
  })

  return rows.map((row) => {
    const { contacts, ...user } = row.guardian.user
    return {
      ...row,
      guardian: {
        ...row.guardian,
        phone: contacts[0]?.phone ?? null,
        user,
      },
    }
  })
}

/** Identifiants User des tuteurs de l'école (ou d'une classe précise) pour diffusion d'annonces. */
export async function getGuardianUserIdsForSchool(schoolId: string, classroomId?: string) {
  const rows = await prisma.guardianStudent.findMany({
    where: {
      guardian: { user: { deletedAt: null } },
      student: {
        schoolId,
        deletedAt: null,
        status: 'ACTIVE',
        ...(classroomId ? { enrollments: { some: { schoolId, classroomId, leftAt: null, deletedAt: null } } } : {}),
      },
    },
    select: { guardian: { select: { userId: true } } },
  })
  return [...new Set(rows.map((r) => r.guardian.userId))]
}
