import 'server-only'
import { hashPassword } from 'better-auth/crypto'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'
import { prisma } from '@/lib/prisma'
import { createAuthUser, deleteJustCreatedAuthUser } from '@/services/auth-user/server'
import { createPerson, deleteJustCreatedPerson, findPersonNames } from '@/services/user/server'
import type { AccountOutput } from '@/services/user/validation'

export type CreatedAccount = { userId: string; createdPerson: boolean }

/**
 * Personne + compte de connexion + identifiant `credential`, en une transaction.
 * - Sans `existingUserId` : la personne est créée (identité = prénom/nom du formulaire) puis son compte (même id).
 * - Avec `existingUserId` : le compte est attaché à la personne déjà connue (enseignant ou parent créé sans compte) ;
 *   son identité fait foi, le prénom/nom du formulaire n'est pas utilisé.
 * null si l'email est déjà pris (ou si cette personne a déjà un compte).
 */
export async function createAccount(
  { email, password, firstName, lastName }: AccountOutput,
  options: { mustChangePassword?: boolean; existingUserId?: string } = {},
): Promise<CreatedAccount | null> {
  const normalizedEmail = email.trim().toLowerCase()
  const passwordHash = await hashPassword(password)

  try {
    return await prisma.$transaction(async (tx) => {
      let userId = options.existingUserId
      let person = { firstName, lastName }
      if (userId) {
        const existing = await findPersonNames(tx, userId)
        if (!existing) throw new Error('Personne introuvable pour le rattachement du compte')
        person = existing
      } else {
        userId = (await createPerson(tx, person)).id
      }

      await createAuthUser(tx, {
        userId,
        email: normalizedEmail,
        person,
        mustChangePassword: options.mustChangePassword ?? false,
      })
      await tx.account.create({
        data: { userId, accountId: userId, providerId: 'credential', password: passwordHash },
        select: { id: true },
      })
      return { userId, createdPerson: options.existingUserId === undefined }
    })
  } catch (error) {
    if (error instanceof PrismaClientKnownRequestError && error.code === 'P2002') return null
    throw error
  }
}

/**
 * Compensation d'une suite d'opérations échouée après `createAccount` : retire ce que la requête a créé.
 * Une personne créée ici disparaît avec son compte (cascade) ; une personne préexistante garde son identité.
 */
export async function rollbackCreatedAccount(created: CreatedAccount) {
  if (created.createdPerson) await deleteJustCreatedPerson(created.userId)
  else await deleteJustCreatedAuthUser(created.userId)
}
