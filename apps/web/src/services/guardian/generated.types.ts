// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types guardian
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createGuardianRecord, updateGuardianRecord, getGuardians, getGuardian, findGuardianInSchool } from './database'

export type CreateGuardianRecordDto = Awaited<ReturnType<typeof createGuardianRecord>>
export type UpdateGuardianRecordDto = Awaited<ReturnType<typeof updateGuardianRecord>>
export type GetGuardiansDto = Awaited<ReturnType<typeof getGuardians>>
export type GetGuardianDto = Awaited<ReturnType<typeof getGuardian>>
export type FindGuardianInSchoolDto = Awaited<ReturnType<typeof findGuardianInSchool>>
