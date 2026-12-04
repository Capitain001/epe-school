import { prisma } from '@/lib/prisma'

export async function getUserPermissionsInSchool(schoolId: string, userId: string) {
  const userFunctions = await prisma.userFunction.findMany({
    where: { schoolId, userId },
    select: { function: { select: { permissions: { select: { resource: true, action: true } } } } },
  })
  return userFunctions.flatMap((uf) => uf.function.permissions)
}
