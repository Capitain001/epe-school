import { prisma } from '@/lib/prisma'

/** Un compte de connexion existe-t-il pour cet email ? (l'email n'existe que sur le compte, jamais sur la personne) */
export async function authUserExistsByEmail(email: string) {
  const account = await prisma.authUser.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true },
  })
  return account !== null
}
