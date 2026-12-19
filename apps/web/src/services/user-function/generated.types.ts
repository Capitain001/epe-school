// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types user-function
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { getUserPermissionsInSchool } from './database'

export type GetUserPermissionsInSchoolDto = Awaited<ReturnType<typeof getUserPermissionsInSchool>>
