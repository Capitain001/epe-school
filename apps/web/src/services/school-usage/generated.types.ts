// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types school-usage
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createSchoolUsage } from './database'

export type CreateSchoolUsageDto = Awaited<ReturnType<typeof createSchoolUsage>>
