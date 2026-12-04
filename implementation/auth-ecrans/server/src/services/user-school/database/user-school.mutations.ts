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
