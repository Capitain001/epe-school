// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types academic-year
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createAcademicYear, updateAcademicYear, setCurrentAcademicYear, getAcademicYears } from './database'

export type CreateAcademicYearDto = Awaited<ReturnType<typeof createAcademicYear>>
export type UpdateAcademicYearDto = Awaited<ReturnType<typeof updateAcademicYear>>
export type SetCurrentAcademicYearDto = Awaited<ReturnType<typeof setCurrentAcademicYear>>
export type GetAcademicYearsDto = Awaited<ReturnType<typeof getAcademicYears>>
