import type { Prisma } from '@/generated/prisma/client'

export async function createSchool(tx: Prisma.TransactionClient, data: Prisma.SchoolUncheckedCreateInput) {
  return tx.school.create({ data, select: { id: true, name: true } })
}
