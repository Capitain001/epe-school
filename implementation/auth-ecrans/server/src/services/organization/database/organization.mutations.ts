import type { Prisma } from '@/generated/prisma/client'

export async function createOrganization(tx: Prisma.TransactionClient, name: string) {
  return tx.organization.create({ data: { name }, select: { id: true } })
}
