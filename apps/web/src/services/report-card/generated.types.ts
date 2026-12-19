// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types report-card
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createPublishedReportCardInTx, revokeReportCard, getReportCards, findExistingReportCardVersions } from './database'

export type CreatePublishedReportCardInTxDto = Awaited<ReturnType<typeof createPublishedReportCardInTx>>
export type RevokeReportCardDto = Awaited<ReturnType<typeof revokeReportCard>>
export type GetReportCardsDto = Awaited<ReturnType<typeof getReportCards>>
export type FindExistingReportCardVersionsDto = Awaited<ReturnType<typeof findExistingReportCardVersions>>
