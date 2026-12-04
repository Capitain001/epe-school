import { prisma } from '@/lib/prisma'

const activeMembershipWhere = {
  status: 'ACTIVE',
  user: { status: 'ACTIVE', deletedAt: null },
  school: { deletedAt: null },
} as const

// Pas de "use cache" : un retrait de droit doit être immédiat.
export async function getActiveUserSchoolRoles(schoolId: string, userId: string) {
  const memberships = await prisma.userSchool.findMany({
    where: { schoolId, userId, ...activeMembershipWhere },
    select: { role: true },
  })
  return memberships.map((m) => m.role)
}

export async function getActiveUserSchools(userId: string) {
  return prisma.userSchool.findMany({
    where: { userId, ...activeMembershipWhere },
    select: { role: true, school: { select: { id: true, name: true } } },
  })
}
