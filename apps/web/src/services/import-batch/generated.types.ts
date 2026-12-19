// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types import-batch
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createImportBatchInTx, markImportBatchAppliedInTx, markImportBatchCanceledInTx, getImportBatches, getImportBatch, findImportBatchForAction } from './database'

export type CreateImportBatchInTxDto = Awaited<ReturnType<typeof createImportBatchInTx>>
export type MarkImportBatchAppliedInTxDto = Awaited<ReturnType<typeof markImportBatchAppliedInTx>>
export type MarkImportBatchCanceledInTxDto = Awaited<ReturnType<typeof markImportBatchCanceledInTx>>
export type GetImportBatchesDto = Awaited<ReturnType<typeof getImportBatches>>
export type GetImportBatchDto = Awaited<ReturnType<typeof getImportBatch>>
export type FindImportBatchForActionDto = Awaited<ReturnType<typeof findImportBatchForAction>>
