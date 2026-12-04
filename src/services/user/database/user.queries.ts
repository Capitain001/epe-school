import { prisma } from '@/lib/prisma'

export async function userExistsByEmail(email: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true },
  })
  return user !== null
}
