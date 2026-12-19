// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types import-row
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createImportRowsInTx, getValidImportRowsInTx, markImportRowAppliedInTx, purgeOldImportRows } from './database'

export type CreateImportRowsInTxDto = Awaited<ReturnType<typeof createImportRowsInTx>>
export type GetValidImportRowsInTxDto = Awaited<ReturnType<typeof getValidImportRowsInTx>>
export type MarkImportRowAppliedInTxDto = Awaited<ReturnType<typeof markImportRowAppliedInTx>>
export type PurgeOldImportRowsDto = Awaited<ReturnType<typeof purgeOldImportRows>>
