// Constantes de rétention R4 (`docs/PLAN.md` §3) et calcul pur des dates limites.

export const RETENTION_DAYS = {
  /** Lignes d'import (`ImportRow`) des lots appliqués/annulés. */
  IMPORT_ROWS: 30,
  /** Journal d'idempotence (`SyncReceipt`). */
  SYNC_RECEIPTS: 90,
  /** Charge utile brute (`PaymentTransaction.rawPayload`) après rapprochement. */
  PAYMENT_TX_RAW_PAYLOAD: 90,
  /** Fichier d'un document supprimé (la ligne reste, historique) — T2a D12. */
  DELETED_DOCUMENT_FILES: 30,
} as const

const DAY_MS = 24 * 60 * 60 * 1000

export function computePurgeCutoffs(now: Date = new Date()) {
  const ms = now.getTime()
  return {
    importRowsBefore: new Date(ms - RETENTION_DAYS.IMPORT_ROWS * DAY_MS),
    syncReceiptsBefore: new Date(ms - RETENTION_DAYS.SYNC_RECEIPTS * DAY_MS),
    paymentTxPayloadsBefore: new Date(ms - RETENTION_DAYS.PAYMENT_TX_RAW_PAYLOAD * DAY_MS),
    deletedDocumentFilesBefore: new Date(ms - RETENTION_DAYS.DELETED_DOCUMENT_FILES * DAY_MS),
  }
}
