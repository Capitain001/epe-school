// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types school
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createSchool, getSchoolName, getSchoolIdentity, getSchoolTimezone, getSchoolHeaderForPdf } from './database'

export type CreateSchoolDto = Awaited<ReturnType<typeof createSchool>>
export type GetSchoolNameDto = Awaited<ReturnType<typeof getSchoolName>>
export type GetSchoolIdentityDto = Awaited<ReturnType<typeof getSchoolIdentity>>
export type GetSchoolTimezoneDto = Awaited<ReturnType<typeof getSchoolTimezone>>
export type GetSchoolHeaderForPdfDto = Awaited<ReturnType<typeof getSchoolHeaderForPdf>>
