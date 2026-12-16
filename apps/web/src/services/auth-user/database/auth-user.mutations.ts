import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/generated/prisma/client'
import { formatAuthName } from '../policy'

type PersonName = { firstName: string; lastName: string }

/**
 * Attache un compte à une personne EXISTANTE : `id` = User.id, la FK refuse tout compte orphelin.
 * Le nom est la projection du profil (voir `formatAuthName`) ; il n'est jamais saisi séparément.
 */
export async function createAuthUser(
  tx: Prisma.TransactionClient,
  data: { userId: string; email: string; person: PersonName; mustChangePassword?: boolean },
) {
  return tx.authUser.create({
    data: {
      id: data.userId,
      email: data.email,
      name: formatAuthName(data.person, data.email),
      mustChangePassword: data.mustChangePassword ?? false,
    },
    select: { id: true },
  })
}

/**
 * SEUL point d'écriture de `AuthUser.name` après la création : à appeler quand le prénom ou le nom
 * d'une personne change. Sans compte, ne fait rien (updateMany ne lève pas d'erreur).
 */
export async function projectAuthUserName(tx: Prisma.TransactionClient, userId: string, person: PersonName) {
  const account = await tx.authUser.findUnique({ where: { id: userId }, select: { email: true } })
  if (!account) return
  await tx.authUser.update({
    where: { id: userId },
    data: { name: formatAuthName(person, account.email) },
    select: { id: true },
  })
}

/** Compensation uniquement : compte créé dans la requête en cours, pour une personne qui, elle, existait déjà. */
export async function deleteJustCreatedAuthUser(userId: string) {
  await prisma.authUser.delete({ where: { id: userId }, select: { id: true } })
}

export async function setMustChangePassword(userId: string, mustChangePassword: boolean) {
  await prisma.authUser.update({ where: { id: userId }, data: { mustChangePassword }, select: { id: true } })
}
