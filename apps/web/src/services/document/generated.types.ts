// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types document
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createDocumentInTx, softDeleteDocumentInTx, getDocuments, findDocument, getDocumentFileRefs, getActiveDocumentBytesBySchool, getActiveDocumentsForReplication, getDocumentsForCloudPurge } from './database'

export type CreateDocumentInTxDto = Awaited<ReturnType<typeof createDocumentInTx>>
export type SoftDeleteDocumentInTxDto = Awaited<ReturnType<typeof softDeleteDocumentInTx>>
export type GetDocumentsDto = Awaited<ReturnType<typeof getDocuments>>
export type FindDocumentDto = Awaited<ReturnType<typeof findDocument>>
export type GetDocumentFileRefsDto = Awaited<ReturnType<typeof getDocumentFileRefs>>
export type GetActiveDocumentBytesBySchoolDto = Awaited<ReturnType<typeof getActiveDocumentBytesBySchool>>
export type GetActiveDocumentsForReplicationDto = Awaited<ReturnType<typeof getActiveDocumentsForReplication>>
export type GetDocumentsForCloudPurgeDto = Awaited<ReturnType<typeof getDocumentsForCloudPurge>>
