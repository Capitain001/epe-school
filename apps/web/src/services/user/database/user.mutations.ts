import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/generated/prisma/client'
import { projectAuthUserName } from '@/services/auth-user/server'

export type PersonData = {
  firstName: string
  lastName: string
  sex?: 'MALE' | 'FEMALE' | null
  dateOfBirth?: Date | null
  birthPlace?: string | null
}

/** Crée la personne (identité métier). Son id est généré par la DB ; un compte pourra s'y attacher ensuite. */
export async function createPerson(tx: Prisma.TransactionClient, data: PersonData) {
  return tx.user.create({ data, select: { id: true } })
}

/**
 * Met à jour l'identité d'une personne. Si le prénom ou le nom change, le nom du compte (projection Better Auth)
 * est réécrit par le service auth-user, dans la même transaction.
 */
export async function updatePerson(tx: Prisma.TransactionClient, userId: string, data: Partial<PersonData>) {
  const person = await tx.user.update({
    where: { id: userId },
    data,
    select: { firstName: true, lastName: true },
  })
  if (data.firstName !== undefined || data.lastName !== undefined) await projectAuthUserName(tx, userId, person)
  return person
}

/** Compensation uniquement : personne créée dans la requête en cours, sans donnée liée. Emporte son compte (cascade). */
export async function deleteJustCreatedPerson(userId: string) {
  await prisma.user.delete({ where: { id: userId }, select: { id: true } })
}

/** Photo de la personne : chemin storage relatif (voir `avatar.policy.ts`), ou null pour la retirer. */
export async function setPersonAvatar(userId: string, avatarUrl: string | null) {
  return prisma.user.update({ where: { id: userId }, data: { avatarUrl }, select: { id: true } })
}
