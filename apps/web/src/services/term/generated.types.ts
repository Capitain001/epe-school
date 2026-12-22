// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types term
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createTerm, updateTerm, deleteTerm, getTerms, getTerm, findTermForReport } from './database'

export type CreateTermDto = Awaited<ReturnType<typeof createTerm>>
export type UpdateTermDto = Awaited<ReturnType<typeof updateTerm>>
export type DeleteTermDto = Awaited<ReturnType<typeof deleteTerm>>
export type GetTermsDto = Awaited<ReturnType<typeof getTerms>>
export type GetTermDto = Awaited<ReturnType<typeof getTerm>>
export type FindTermForReportDto = Awaited<ReturnType<typeof findTermForReport>>
