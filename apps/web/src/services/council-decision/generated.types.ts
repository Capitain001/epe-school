// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types council-decision
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { saveCouncilDecision, getCouncilDecisions, findCouncilDecisionForReport } from './database'

export type SaveCouncilDecisionDto = Awaited<ReturnType<typeof saveCouncilDecision>>
export type GetCouncilDecisionsDto = Awaited<ReturnType<typeof getCouncilDecisions>>
export type FindCouncilDecisionForReportDto = Awaited<ReturnType<typeof findCouncilDecisionForReport>>
