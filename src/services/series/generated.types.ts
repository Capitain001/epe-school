// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types series
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createSeries, updateSeries, deleteSeries, getSeriesList, getSeries } from './database'

export type CreateSeriesDto = Awaited<ReturnType<typeof createSeries>>
export type UpdateSeriesDto = Awaited<ReturnType<typeof updateSeries>>
export type DeleteSeriesDto = Awaited<ReturnType<typeof deleteSeries>>
export type GetSeriesListDto = Awaited<ReturnType<typeof getSeriesList>>
export type GetSeriesDto = Awaited<ReturnType<typeof getSeries>>
