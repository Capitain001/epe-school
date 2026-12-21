import type { ImportKind, Prisma } from '@/generated/prisma/client'
import { tryConstraint } from '@/utils/server/prisma'

export async function createImportBatchInTx(
  tx: Prisma.TransactionClient,
  data: {
    schoolId: string
    kind: ImportKind
    fileName: string
    totalRows: number
    validRows: number
    errorRows: number
    createdById: string
  },
) {
  return tryConstraint(
    tx.importBatch.create({
      data,
      select: { id: true, kind: true, fileName: true, status: true, totalRows: true, validRows: true, errorRows: true },
    }),
  )
}

export async function markImportBatchAppliedInTx(
  tx: Prisma.TransactionClient,
  batchId: string,
  schoolId: string,
) {
  return tryConstraint(
    tx.importBatch.update({
      where: { id: batchId, schoolId },
      data: { status: 'APPLIED', appliedAt: new Date() },
      select: { id: true, status: true, appliedAt: true },
    }),
  )
}

export async function markImportBatchCanceledInTx(
  tx: Prisma.TransactionClient,
  batchId: string,
  schoolId: string,
) {
  return tryConstraint(
    tx.importBatch.update({
      where: { id: batchId, schoolId },
      data: { status: 'CANCELED' },
      select: { id: true, status: true },
    }),
  )
}

/** Annule un brouillon précédent uniquement s'il est encore en `PREVIEW` dans cette école. */
export async function cancelPreviewBatchIfPendingInTx(
  tx: Prisma.TransactionClient,
  batchId: string,
  schoolId: string,
) {
  await tx.importBatch.updateMany({
    where: { id: batchId, schoolId, status: 'PREVIEW' },
    data: { status: 'CANCELED' },
  })
}
