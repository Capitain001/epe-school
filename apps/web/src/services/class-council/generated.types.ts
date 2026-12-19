// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types class-council
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createClassCouncil, updateClassCouncil, setClassCouncilClosed, getClassCouncils, findClassCouncilStatus } from './database'

export type CreateClassCouncilDto = Awaited<ReturnType<typeof createClassCouncil>>
export type UpdateClassCouncilDto = Awaited<ReturnType<typeof updateClassCouncil>>
export type SetClassCouncilClosedDto = Awaited<ReturnType<typeof setClassCouncilClosed>>
export type GetClassCouncilsDto = Awaited<ReturnType<typeof getClassCouncils>>
export type FindClassCouncilStatusDto = Awaited<ReturnType<typeof findClassCouncilStatus>>
