// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types sync-receipt
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { recordSyncReceipt, purgeOldSyncReceipts, findSyncReceipt } from './database'

export type RecordSyncReceiptDto = Awaited<ReturnType<typeof recordSyncReceipt>>
export type PurgeOldSyncReceiptsDto = Awaited<ReturnType<typeof purgeOldSyncReceipts>>
export type FindSyncReceiptDto = Awaited<ReturnType<typeof findSyncReceipt>>
