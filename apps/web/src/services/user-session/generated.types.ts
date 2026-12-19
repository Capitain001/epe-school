// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types user-session
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createUserSession, attachUserSessionToSchool, markUserSessionsRevoked, getSchoolUserSessions, getFirstLoginTimes, getFirstLoginTimesByDevice, getLoginStatsByUser, findUserSessionInSchool, getOpenAuthSessionIdsOfDevice } from './database'

export type CreateUserSessionDto = Awaited<ReturnType<typeof createUserSession>>
export type AttachUserSessionToSchoolDto = Awaited<ReturnType<typeof attachUserSessionToSchool>>
export type MarkUserSessionsRevokedDto = Awaited<ReturnType<typeof markUserSessionsRevoked>>
export type GetSchoolUserSessionsDto = Awaited<ReturnType<typeof getSchoolUserSessions>>
export type GetFirstLoginTimesDto = Awaited<ReturnType<typeof getFirstLoginTimes>>
export type GetFirstLoginTimesByDeviceDto = Awaited<ReturnType<typeof getFirstLoginTimesByDevice>>
export type GetLoginStatsByUserDto = Awaited<ReturnType<typeof getLoginStatsByUser>>
export type FindUserSessionInSchoolDto = Awaited<ReturnType<typeof findUserSessionInSchool>>
export type GetOpenAuthSessionIdsOfDeviceDto = Awaited<ReturnType<typeof getOpenAuthSessionIdsOfDevice>>
