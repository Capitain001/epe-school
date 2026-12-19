// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types evaluation
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createEvaluation, updateEvaluation, setEvaluationLocked, removeEvaluation, getEvaluations, findEvaluationForGrading } from './database'

export type CreateEvaluationDto = Awaited<ReturnType<typeof createEvaluation>>
export type UpdateEvaluationDto = Awaited<ReturnType<typeof updateEvaluation>>
export type SetEvaluationLockedDto = Awaited<ReturnType<typeof setEvaluationLocked>>
export type RemoveEvaluationDto = Awaited<ReturnType<typeof removeEvaluation>>
export type GetEvaluationsDto = Awaited<ReturnType<typeof getEvaluations>>
export type FindEvaluationForGradingDto = Awaited<ReturnType<typeof findEvaluationForGrading>>
