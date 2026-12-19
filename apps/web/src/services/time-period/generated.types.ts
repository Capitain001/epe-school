// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types time-period
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createTimePeriod, updateTimePeriod, deleteTimePeriod, getTimePeriods, getTimePeriod, getTimePeriodForSlot } from './database'

export type CreateTimePeriodDto = Awaited<ReturnType<typeof createTimePeriod>>
export type UpdateTimePeriodDto = Awaited<ReturnType<typeof updateTimePeriod>>
export type DeleteTimePeriodDto = Awaited<ReturnType<typeof deleteTimePeriod>>
export type GetTimePeriodsDto = Awaited<ReturnType<typeof getTimePeriods>>
export type GetTimePeriodDto = Awaited<ReturnType<typeof getTimePeriod>>
export type GetTimePeriodForSlotDto = Awaited<ReturnType<typeof getTimePeriodForSlot>>
