// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types number-range
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { issueNumberRange, consumeNextFromRange, getNumberRanges } from './database'

export type IssueNumberRangeDto = Awaited<ReturnType<typeof issueNumberRange>>
export type ConsumeNextFromRangeDto = Awaited<ReturnType<typeof consumeNextFromRange>>
export type GetNumberRangesDto = Awaited<ReturnType<typeof getNumberRanges>>
