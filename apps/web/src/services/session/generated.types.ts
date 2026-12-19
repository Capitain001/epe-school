// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types session
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { updateSessionActiveSchool, deleteAuthSessions, getAuthSessionExpiries, countOpenAuthSessionsByUser, findAuthSessionIdsOfUserInSchool, findOtherAuthSessionIds } from './database'

export type UpdateSessionActiveSchoolDto = Awaited<ReturnType<typeof updateSessionActiveSchool>>
export type DeleteAuthSessionsDto = Awaited<ReturnType<typeof deleteAuthSessions>>
export type GetAuthSessionExpiriesDto = Awaited<ReturnType<typeof getAuthSessionExpiries>>
export type CountOpenAuthSessionsByUserDto = Awaited<ReturnType<typeof countOpenAuthSessionsByUser>>
export type FindAuthSessionIdsOfUserInSchoolDto = Awaited<ReturnType<typeof findAuthSessionIdsOfUserInSchool>>
export type FindOtherAuthSessionIdsDto = Awaited<ReturnType<typeof findOtherAuthSessionIds>>
