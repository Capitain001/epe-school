import { cacheLife, cacheTag } from 'next/cache'
import { CACHE } from '@/cache/server/key'
// import type { Prisma } from '@/generated/prisma/client' mal fait
import { prisma } from '@/lib/prisma'
import { Prisma } from '@/generated/prisma/browser'

// Sélection de la liste des lots d'import : champs scalaires du lot + auteur minimal
export const batchListSelect = {
  id: true,
  kind: true,
  fileName: true,
  status: true,
  totalRows: true,
  validRows: true,
  errorRows: true,
  createdAt: true,
  appliedAt: true,
  createdBy: { select: { id: true, firstName: true, lastName: true } },
} as const satisfies Prisma.ImportBatchSelect

// Forme Prisma brute renvoyée par la query, sans mapping côté serveur
export type BatchListRow = Prisma.ImportBatchGetPayload<{ select: typeof batchListSelect }>

export async function getImportBatches(schoolId: string) {
  'use cache'
  cacheTag(CACHE.IMPORT_BATCH(schoolId))
  cacheLife(CACHE.IMPORT_BATCH.life)

  return prisma.importBatch.findMany({
    where: { schoolId },
    select: batchListSelect,
    orderBy: [{ createdAt: 'desc' }],
  })
}

export async function getImportBatch(batchId: string, schoolId: string) {
  'use cache'
  cacheTag(CACHE.IMPORT_BATCH(schoolId, batchId))
  cacheLife(CACHE.IMPORT_BATCH.life)

  return prisma.importBatch.findFirst({
    where: { id: batchId, schoolId },
    select: {
      ...batchListSelect,
      rows: {
        select: { id: true, rowNumber: true, data: true, status: true, errors: true, createdId: true },
        orderBy: { rowNumber: 'asc' },
      },
    },
  })
}

/** Lecture non cachée pour orchestrer l'application ou l'annulation d'un lot. */
export async function findImportBatchForAction(
  client: Prisma.TransactionClient | typeof prisma,
  batchId: string,
  schoolId: string,
) {
  return client.importBatch.findFirst({
    where: { id: batchId, schoolId },
    select: { id: true, kind: true, status: true, totalRows: true, validRows: true, errorRows: true },
  })
}
