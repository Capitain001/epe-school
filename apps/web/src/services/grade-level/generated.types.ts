// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types grade-level
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createGradeLevel, updateGradeLevel, deleteGradeLevel, getGradeLevels, getGradeLevel } from './database'

export type CreateGradeLevelDto = Awaited<ReturnType<typeof createGradeLevel>>
export type UpdateGradeLevelDto = Awaited<ReturnType<typeof updateGradeLevel>>
export type DeleteGradeLevelDto = Awaited<ReturnType<typeof deleteGradeLevel>>
export type GetGradeLevelsDto = Awaited<ReturnType<typeof getGradeLevels>>
export type GetGradeLevelDto = Awaited<ReturnType<typeof getGradeLevel>>
