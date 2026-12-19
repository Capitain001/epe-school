// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types discipline-sanction
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createDisciplineSanction, markSanctionGuardianNotified, getDisciplineSanctions } from './database'

export type CreateDisciplineSanctionDto = Awaited<ReturnType<typeof createDisciplineSanction>>
export type MarkSanctionGuardianNotifiedDto = Awaited<ReturnType<typeof markSanctionGuardianNotified>>
export type GetDisciplineSanctionsDto = Awaited<ReturnType<typeof getDisciplineSanctions>>
