import { prisma } from '@/lib/prisma'

/** Compensation uniquement : compte créé dans la requête en cours, sans donnée liée. */
export async function deleteJustCreatedUser(userId: string) {
  await prisma.user.delete({ where: { id: userId }, select: { id: true } })
}

export async function setMustChangePassword(userId: string, mustChangePassword: boolean) {
  await prisma.user.update({ where: { id: userId }, data: { mustChangePassword }, select: { id: true } })
}
