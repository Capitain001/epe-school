import 'server-only'
import { purgeOldImportRows } from '@/services/import-row/server'
import { purgeOldTransactionPayloads } from '@/services/payment-transaction/server'
import { purgeOldSyncReceipts } from '@/services/sync-receipt/server'
import { purgeDocumentFiles } from './purgeDocumentFiles'
import { computePurgeCutoffs } from './retentionPolicy'

/**
 * Exécute les purges de données personnelles brutes définies en R4 (`docs/PLAN.md`).
 * Peut être invoquée par cron ou via `bun run maintenance:purge`.
 */
export async function purgeRawData(now: Date = new Date()) {
  const cutoffs = computePurgeCutoffs(now)

  const deletedImportRows = await purgeOldImportRows(cutoffs.importRowsBefore)
  const deletedSyncReceipts = await purgeOldSyncReceipts(cutoffs.syncReceiptsBefore)
  const clearedPaymentTxPayloads = await purgeOldTransactionPayloads(cutoffs.paymentTxPayloadsBefore)

  const documentFiles = await purgeDocumentFiles(now, cutoffs.deletedDocumentFilesBefore)

  return {
    executedAt: now.toISOString(),
    cutoffs: {
      importRowsBefore: cutoffs.importRowsBefore.toISOString(),
      syncReceiptsBefore: cutoffs.syncReceiptsBefore.toISOString(),
      paymentTxPayloadsBefore: cutoffs.paymentTxPayloadsBefore.toISOString(),
      deletedDocumentFilesBefore: cutoffs.deletedDocumentFilesBefore.toISOString(),
    },
    deletedImportRows,
    deletedSyncReceipts,
    clearedPaymentTxPayloads,
    documentFiles,
  }
}
