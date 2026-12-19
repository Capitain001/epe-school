import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
import { prisma } from '@/lib/prisma'

function guardianSelect(schoolId: string) {
  return {
    id: true,
    userId: true,
    occupation: true,
    user: { select: { firstName: true, lastName: true, authUser: { select: { email: true } } } },
    children: {
      where: { student: { schoolId, deletedAt: null } },
      select: {
        id: true,
        studentId: true,
        relationship: true,
        isPrimary: true,
        isFinancialResponsible: true,
        canPickUp: true,
        hasLegalCustody: true,
        student: { select: { id: true, matricule: true, user: { select: { firstName: true, lastName: true } } } },
      },
      orderBy: { isPrimary: 'desc' as const },
    },
  } as const
}

export async function getGuardians(schoolId: string) {
  'use cache'
  cacheTag(CACHE.GUARDIAN(schoolId))
  cacheLife(CACHE.GUARDIAN.life)

  const guardians = await prisma.guardian.findMany({
    where: {
      user: { deletedAt: null },
      children: { some: { student: { schoolId, deletedAt: null } } },
    },
    select: guardianSelect(schoolId),
    orderBy: [{ user: { lastName: 'asc' } }, { user: { firstName: 'asc' } }],
  })

  return guardians.map(({ user: { authUser, ...person }, ...guardian }) => ({
    ...guardian,
    user: { ...person, email: authUser?.email ?? null },
  }))
}

export async function getGuardian(guardianId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.GUARDIAN(schoolId, guardianId))
  cacheLife(CACHE.GUARDIAN.life)

  const guardian = await prisma.guardian.findFirst({
    where: {
      id: guardianId,
      user: { deletedAt: null },
      children: { some: { student: { schoolId, deletedAt: null } } },
    },
    select: guardianSelect(schoolId),
  })
  if (!guardian) return null

  const { user: { authUser, ...person }, ...rest } = guardian
  return { ...rest, user: { ...person, email: authUser?.email ?? null } }
}

/** Lecture non cachée vérifiant qu'un tuteur est rattaché à au moins un élève de l'école. */
export async function findGuardianInSchool(guardianId: string, schoolId: string) {
  return prisma.guardian.findFirst({
    where: {
      id: guardianId,
      user: { deletedAt: null },
      children: { some: { student: { schoolId, deletedAt: null } } },
    },
    select: { id: true, userId: true },
  })
}
