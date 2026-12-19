import { prisma } from '@/lib/prisma'
import type { Prisma } from '@/generated/prisma/client'

export async function createSchoolUsage(tx: Prisma.TransactionClient, schoolId: string) {
  await tx.schoolUsage.create({ data: { schoolId, currentUsers: 1 }, select: { id: true } })
}

/**
 * Réserve `bytes` dans la même transaction que la ligne Document. L'incrément conditionnel fait foi si deux envois
 * se croisent à la limite : retourne false (rien d'écrit) si la limite serait dépassée. `limit` null = illimité.
 */
export async function reserveStorageInTx(tx: Prisma.TransactionClient, schoolId: string, bytes: number, limit: number | null) {
  await tx.$executeRaw`INSERT INTO "public"."SchoolUsage" ("id", "schoolId", "updatedAt") VALUES (gen_random_uuid(), ${schoolId}::uuid, now()) ON CONFLICT ("schoolId") DO NOTHING`
  const updated = await tx.$executeRaw`
    UPDATE "public"."SchoolUsage" SET "usedStorage" = "usedStorage" + ${bytes}, "updatedAt" = now()
    WHERE "schoolId" = ${schoolId}::uuid AND (${limit}::bigint IS NULL OR "usedStorage" + ${bytes} <= ${limit}::bigint)`
  return updated === 1
}

/** Libère `bytes` à la suppression logique d'un document (jamais sous zéro). */
export async function releaseStorageInTx(tx: Prisma.TransactionClient, schoolId: string, bytes: number) {
  await tx.$executeRaw`UPDATE "public"."SchoolUsage" SET "usedStorage" = GREATEST("usedStorage" - ${bytes}, 0), "updatedAt" = now() WHERE "schoolId" = ${schoolId}::uuid`
}

/** Recalcule l'usage depuis les documents actifs : la purge signale l'écart, elle ne le corrige pas en silence. */
export async function sumActiveDocumentBytes(schoolId: string) {
  const total = await prisma.document.aggregate({ where: { schoolId, deletedAt: null }, _sum: { sizeBytes: true } })
  return total._sum.sizeBytes ?? 0
}
