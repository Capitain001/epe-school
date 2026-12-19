// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types absence-justification
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createAbsenceJustification, markJustificationReviewedInTx, getAbsenceJustifications, findJustificationForReview } from './database'

export type CreateAbsenceJustificationDto = Awaited<ReturnType<typeof createAbsenceJustification>>
export type MarkJustificationReviewedInTxDto = Awaited<ReturnType<typeof markJustificationReviewedInTx>>
export type GetAbsenceJustificationsDto = Awaited<ReturnType<typeof getAbsenceJustifications>>
export type FindJustificationForReviewDto = Awaited<ReturnType<typeof findJustificationForReview>>
