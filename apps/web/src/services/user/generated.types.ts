// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types user
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createPerson, updatePerson, deleteJustCreatedPerson, findPersonNames } from './database'

export type CreatePersonDto = Awaited<ReturnType<typeof createPerson>>
export type UpdatePersonDto = Awaited<ReturnType<typeof updatePerson>>
export type DeleteJustCreatedPersonDto = Awaited<ReturnType<typeof deleteJustCreatedPerson>>
export type FindPersonNamesDto = Awaited<ReturnType<typeof findPersonNames>>
