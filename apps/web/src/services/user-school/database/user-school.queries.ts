import { prisma } from '@/lib/prisma'
import { PERSONNEL_ASSIGNABLE_FUNCTION_NAMES } from '@/services/user-function/policy'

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

export async function getActiveSchoolPersonnel(schoolId: string) {
  const memberships = await prisma.userSchool.findMany({
    where: { schoolId, ...activeMembershipWhere },
    select: {
      role: true,
      user: {
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          functions: {
            where: {
              schoolId,
              function: {
                isSystem: true,
                name: { in: [...PERSONNEL_ASSIGNABLE_FUNCTION_NAMES] },
              },
            },
            select: { function: { select: { name: true } } },
          },
        },
      },
    },
  })

  const byUserId = new Map<
    string,
    {
      id: string
      email: string
      firstName: string | null
      lastName: string | null
      roles: typeof memberships[number]['role'][]
      functionNames: Set<string>
    }
  >()

  for (const membership of memberships) {
    const user = membership.user
    const existing = byUserId.get(user.id)
    if (existing) {
      existing.roles.push(membership.role)
      for (const assignment of user.functions) {
        existing.functionNames.add(assignment.function.name)
      }
      continue
    }

    byUserId.set(user.id, {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roles: [membership.role],
      functionNames: new Set(user.functions.map(({ function: assigned }) => assigned.name)),
    })
  }

  return [...byUserId.values()]
    .filter((user) => user.roles.includes('PERSONNEL'))
    .map(({ functionNames, ...user }) => ({
      ...user,
      functionNames: [...functionNames],
    }))
    .sort((left, right) =>
      `${left.lastName ?? ''} ${left.firstName ?? ''}`.localeCompare(
        `${right.lastName ?? ''} ${right.firstName ?? ''}`,
        'fr',
      ),
    )
}

/** Rôles d'un utilisateur dans l'école, quel que soit leur statut (pour savoir sur qui l'on agit). */
export async function getUserRolesInSchool(schoolId: string, userId: string) {
  const rows = await prisma.userSchool.findMany({ where: { schoolId, userId }, select: { role: true } })
  return rows.map((row) => row.role)
}

/** Membres actifs ou bloqués de l'école (les retirés n'apparaissent plus). */
export async function getSchoolMemberships(schoolId: string) {
  return prisma.userSchool.findMany({
    where: { schoolId, status: { in: ['ACTIVE', 'SUSPENDED'] } },
    select: {
      role: true,
      status: true,
      user: { select: { id: true, firstName: true, lastName: true, email: true, mustChangePassword: true } },
    },
  })
}

/** Statuts de toutes les appartenances d'un utilisateur (garde à la connexion). */
export async function getUserMembershipStatuses(userId: string) {
  const rows = await prisma.userSchool.findMany({ where: { userId }, select: { status: true } })
  return rows.map((row) => row.status)
}
