// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types audit-log
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { logAuditAsync } from './database'

export type LogAuditAsyncDto = Awaited<ReturnType<typeof logAuditAsync>>
