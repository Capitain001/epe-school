// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types applicant
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createApplicant, updateApplicantStatus, markApplicantAdmittedInTx, getApplicants, getApplicant, findApplicantForDecision } from './database'

export type CreateApplicantDto = Awaited<ReturnType<typeof createApplicant>>
export type UpdateApplicantStatusDto = Awaited<ReturnType<typeof updateApplicantStatus>>
export type MarkApplicantAdmittedInTxDto = Awaited<ReturnType<typeof markApplicantAdmittedInTx>>
export type GetApplicantsDto = Awaited<ReturnType<typeof getApplicants>>
export type GetApplicantDto = Awaited<ReturnType<typeof getApplicant>>
export type FindApplicantForDecisionDto = Awaited<ReturnType<typeof findApplicantForDecision>>
