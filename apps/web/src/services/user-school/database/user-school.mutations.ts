import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/generated/prisma/client'

type Membership = Pick<Prisma.UserSchoolUncheckedCreateInput, 'userId' | 'schoolId' | 'role' | 'isMain'>

export async function activateUserSchool(tx: Prisma.TransactionClient, data: Membership) {
  const { userId, schoolId, role } = data
  await tx.userSchool.upsert({
    where: { userId_schoolId_role: { userId, schoolId, role } },
    create: data,
    update: { status: 'ACTIVE' },
    select: { id: true },
  })
}

/** Coupe l'accès d'un rôle à l'école (sans supprimer l'historique). L'appelant invalide le cache. */
export async function deactivateUserSchool(
  tx: Prisma.TransactionClient,
  data: Pick<Membership, 'userId' | 'schoolId' | 'role'>,
) {
  await tx.userSchool.updateMany({
    where: { userId: data.userId, schoolId: data.schoolId, role: data.role },
    data: { status: 'INACTIVE' },
  })
}

/** Bloque (ACTIVE → SUSPENDED) ou débloque (SUSPENDED → ACTIVE) un membre ; les rôles retirés restent retirés. */
export async function setMembershipsBlocked(schoolId: string, userId: string, blocked: boolean) {
  const { count } = await prisma.userSchool.updateMany({
    where: { schoolId, userId, status: blocked ? 'ACTIVE' : 'SUSPENDED' },
    data: { status: blocked ? 'SUSPENDED' : 'ACTIVE' },
  })
  return count
}
