import 'server-only'
import { hashPassword } from 'better-auth/crypto'
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client'
import { prisma } from '@/lib/prisma'
import type { AccountOutput } from '@/services/user/validation'

/** null si l'email est déjà pris. */
export async function createAccount(
  { email, password, firstName, lastName }: AccountOutput,
  options: { mustChangePassword?: boolean } = {},
) {
  const normalizedEmail = email.trim().toLowerCase()
  const passwordHash = await hashPassword(password)

  try {
    const user = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: {
          email: normalizedEmail,
          name: `${firstName} ${lastName}`,
          firstName,
          lastName,
          mustChangePassword: options.mustChangePassword ?? false,
        },
        select: { id: true },
      })
      await tx.account.create({
        data: {
          userId: createdUser.id,
          accountId: createdUser.id,
          providerId: 'credential',
          password: passwordHash,
        },
        select: { id: true },
      })
      return createdUser
    })
    return { userId: user.id }
  } catch (error) {
    if (error instanceof PrismaClientKnownRequestError && error.code === 'P2002') return null
    throw error
  }
}
