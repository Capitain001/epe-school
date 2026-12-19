// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types organization
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createOrganization } from './database'

export type CreateOrganizationDto = Awaited<ReturnType<typeof createOrganization>>
