// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types cycle
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createCycle, updateCycle, deleteCycle, getCycles, getCycle } from './database'

export type CreateCycleDto = Awaited<ReturnType<typeof createCycle>>
export type UpdateCycleDto = Awaited<ReturnType<typeof updateCycle>>
export type DeleteCycleDto = Awaited<ReturnType<typeof deleteCycle>>
export type GetCyclesDto = Awaited<ReturnType<typeof getCycles>>
export type GetCycleDto = Awaited<ReturnType<typeof getCycle>>
