// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types user-device
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { upsertUserDevice, setUserDeviceBlocked, findUserDevice, findUserDeviceInSchool } from './database'

export type UpsertUserDeviceDto = Awaited<ReturnType<typeof upsertUserDevice>>
export type SetUserDeviceBlockedDto = Awaited<ReturnType<typeof setUserDeviceBlocked>>
export type FindUserDeviceDto = Awaited<ReturnType<typeof findUserDevice>>
export type FindUserDeviceInSchoolDto = Awaited<ReturnType<typeof findUserDeviceInSchool>>
