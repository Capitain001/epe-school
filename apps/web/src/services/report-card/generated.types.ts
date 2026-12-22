// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types report-card
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createPublishedReportCardInTx, revokeReportCard, setReportCardPdfPath, getReportCards, findExistingReportCardVersions, findReportCardForPdf, getPublishedReportCardsForBatchPdf } from './database'

export type CreatePublishedReportCardInTxDto = Awaited<ReturnType<typeof createPublishedReportCardInTx>>
export type RevokeReportCardDto = Awaited<ReturnType<typeof revokeReportCard>>
export type SetReportCardPdfPathDto = Awaited<ReturnType<typeof setReportCardPdfPath>>
export type GetReportCardsDto = Awaited<ReturnType<typeof getReportCards>>
export type FindExistingReportCardVersionsDto = Awaited<ReturnType<typeof findExistingReportCardVersions>>
export type FindReportCardForPdfDto = Awaited<ReturnType<typeof findReportCardForPdf>>
export type GetPublishedReportCardsForBatchPdfDto = Awaited<ReturnType<typeof getPublishedReportCardsForBatchPdf>>
