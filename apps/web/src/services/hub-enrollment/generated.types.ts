// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types hub-enrollment
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { upsertPendingHubEnrollmentInTx, activateHubEnrollment, revokeHubEnrollment, touchHubEnrollmentSeenInTx, findHubEnrollment, findActiveHubEnrollmentForSchool, getHubEnrollmentsForSchool } from './database'

export type UpsertPendingHubEnrollmentInTxDto = Awaited<ReturnType<typeof upsertPendingHubEnrollmentInTx>>
export type ActivateHubEnrollmentDto = Awaited<ReturnType<typeof activateHubEnrollment>>
export type RevokeHubEnrollmentDto = Awaited<ReturnType<typeof revokeHubEnrollment>>
export type TouchHubEnrollmentSeenInTxDto = Awaited<ReturnType<typeof touchHubEnrollmentSeenInTx>>
export type FindHubEnrollmentDto = Awaited<ReturnType<typeof findHubEnrollment>>
export type FindActiveHubEnrollmentForSchoolDto = Awaited<ReturnType<typeof findActiveHubEnrollmentForSchool>>
export type GetHubEnrollmentsForSchoolDto = Awaited<ReturnType<typeof getHubEnrollmentsForSchool>>
