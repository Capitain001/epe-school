import { prisma } from '@/lib/prisma'
import { PERSONNEL_ASSIGNABLE_FUNCTION_NAMES } from '@/services/user-function/policy'

const activeMembershipWhere = {
  status: 'ACTIVE',
  user: { deletedAt: null, authUser: { is: { status: 'ACTIVE' } } },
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
          authUser: { select: { email: true } },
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
      firstName: string
      lastName: string
      roles: typeof memberships[number]['role'][]
      functionNames: Set<string>
    }
  >()

  for (const membership of memberships) {
    const user = membership.user
    if (!user.authUser) continue // le personnel listé est celui qui peut se connecter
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
      email: user.authUser.email,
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
      `${left.lastName} ${left.firstName}`.localeCompare(
        `${right.lastName} ${right.firstName}`,
        'fr',
      ),
    )
}

/** Rôles d'un utilisateur dans l'école, quel que soit leur statut (pour savoir sur qui l'on agit). */
export async function getUserRolesInSchool(schoolId: string, userId: string) {
  const rows = await prisma.userSchool.findMany({ where: { schoolId, userId }, select: { role: true } })
  return rows.map((row) => row.role)
}

/** Identifiants User du personnel actif (ADMIN, DIRECTOR, PERSONNEL, TEACHER) pour diffusion d'annonces. */
export async function getActiveStaffUserIds(schoolId: string) {
  const rows = await prisma.userSchool.findMany({
    where: {
      schoolId,
      status: 'ACTIVE',
      role: { in: ['ADMIN', 'DIRECTOR', 'PERSONNEL', 'TEACHER'] },
      user: { deletedAt: null },
    },
    select: { userId: true },
    distinct: ['userId'],
  })
  return rows.map((r) => r.userId)
}

/** Comptes des membres actifs ou bloqués de l'école (les retirés et les personnes sans compte n'apparaissent pas). */
export async function getSchoolMemberships(schoolId: string) {
  const memberships = await prisma.userSchool.findMany({
    where: { schoolId, status: { in: ['ACTIVE', 'SUSPENDED'] }, user: { authUser: { isNot: null } } },
    select: {
      role: true,
      status: true,
      user: {
        select: { id: true, firstName: true, lastName: true, authUser: { select: { email: true, mustChangePassword: true } } },
      },
    },
  })
  return memberships.flatMap(({ user: { authUser, ...person }, ...membership }) =>
    authUser ? [{ ...membership, user: { ...person, ...authUser } }] : [],
  )
}

/** Statuts de toutes les appartenances d'un utilisateur (garde à la connexion). */
export async function getUserMembershipStatuses(userId: string) {
  const rows = await prisma.userSchool.findMany({ where: { userId }, select: { status: true } })
  return rows.map((row) => row.status)
}

/** Rattachement d'une pièce jointe (T2a) : la personne est-elle membre de l'école ? Non caché : sert à écrire. */
export async function findUserForDocument(id: string, schoolId: string) {
  return prisma.userSchool.findFirst({ where: { userId: id, schoolId }, select: { userId: true } }).then((row) => (row ? { id: row.userId } : null))
}
