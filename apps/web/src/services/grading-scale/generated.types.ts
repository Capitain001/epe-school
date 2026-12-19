// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types grading-scale
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createGradingScale, updateGradingScale, deleteGradingScale, getGradingScales, findApplicableGradingScale } from './database'

export type CreateGradingScaleDto = Awaited<ReturnType<typeof createGradingScale>>
export type UpdateGradingScaleDto = Awaited<ReturnType<typeof updateGradingScale>>
export type DeleteGradingScaleDto = Awaited<ReturnType<typeof deleteGradingScale>>
export type GetGradingScalesDto = Awaited<ReturnType<typeof getGradingScales>>
export type FindApplicableGradingScaleDto = Awaited<ReturnType<typeof findApplicableGradingScale>>
