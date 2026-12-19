// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types slot-exception
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createSlotException, deleteSlotException, getSlotExceptions } from './database'

export type CreateSlotExceptionDto = Awaited<ReturnType<typeof createSlotException>>
export type DeleteSlotExceptionDto = Awaited<ReturnType<typeof deleteSlotException>>
export type GetSlotExceptionsDto = Awaited<ReturnType<typeof getSlotExceptions>>
