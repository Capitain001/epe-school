// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types document-file-replication
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { markFileReplicated, markFileReplicationFailed, deleteFileReplicationStates, getFileReplicationStates } from './database'

export type MarkFileReplicatedDto = Awaited<ReturnType<typeof markFileReplicated>>
export type MarkFileReplicationFailedDto = Awaited<ReturnType<typeof markFileReplicationFailed>>
export type DeleteFileReplicationStatesDto = Awaited<ReturnType<typeof deleteFileReplicationStates>>
export type GetFileReplicationStatesDto = Awaited<ReturnType<typeof getFileReplicationStates>>
