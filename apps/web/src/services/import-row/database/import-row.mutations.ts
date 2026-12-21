import type { ImportRowStatus, Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { tryConstraint } from '@/utils/server/prisma'

export type ImportRowInsert = {
  schoolId: string
  batchId: string
  rowNumber: number
  data: Prisma.InputJsonValue
  status: ImportRowStatus
  errors?: Prisma.InputJsonValue
}

export async function createImportRowsInTx(tx: Prisma.TransactionClient, rows: ImportRowInsert[]) {
  if (rows.length === 0) return
  await tryConstraint(tx.importRow.createMany({ data: rows }))
}

export async function getValidImportRowsInTx(tx: Prisma.TransactionClient, schoolId: string, batchId: string) {
  return tx.importRow.findMany({
    where: { schoolId, batchId, status: 'VALID' },
    select: { id: true, rowNumber: true, data: true },
    orderBy: { rowNumber: 'asc' },
  })
}

export async function markImportRowAppliedInTx(
  tx: Prisma.TransactionClient,
  rowId: string,
  schoolId: string,
  createdId: string,
) {
  return tryConstraint(
    tx.importRow.update({
      where: { id: rowId, schoolId },
      data: { status: 'APPLIED', createdId },
      select: { id: true },
    }),
  )
}

export async function markImportRowSkippedInTx(
  tx: Prisma.TransactionClient,
  rowId: string,
  schoolId: string,
) {
  return tryConstraint(
    tx.importRow.update({
      where: { id: rowId, schoolId },
      data: { status: 'SKIPPED' },
      select: { id: true },
    }),
  )
}

/** Purge R4 : supprime les lignes de staging des lots APPLIED ou CANCELED plus vieux que `cutoffDate`. */
export async function purgeOldImportRows(cutoffDate: Date) {
  const result = await prisma.importRow.deleteMany({
    where: {
      batch: {
        status: { in: ['APPLIED', 'CANCELED'] },
        OR: [{ appliedAt: { lt: cutoffDate } }, { appliedAt: null, createdAt: { lt: cutoffDate } }],
      },
    },
  })
  return result.count
}
