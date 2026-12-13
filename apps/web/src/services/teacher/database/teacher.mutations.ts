import type { Prisma } from '@/generated/prisma/client'

export async function activateTeacher(tx: Prisma.TransactionClient, userId: string, schoolId: string) {
  await tx.teacher.upsert({
    where: { userId_schoolId: { userId, schoolId } },
    create: { userId, schoolId },
    update: { deletedAt: null },
    select: { id: true },
  })
}
