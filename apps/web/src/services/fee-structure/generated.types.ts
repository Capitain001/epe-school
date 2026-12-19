// ⚠ Fichier généré automatiquement — NE PAS ÉDITER À LA MAIN
// Régénérer : bun run generate:types fee-structure
// Pour surcharger un type, définissez-le dans ./types.ts (jamais écrasé).

import type { createFeeStructure, updateFeeStructure, removeFeeStructure, getFeeStructures, findActiveFeeStructure, findApplicableFeeStructures } from './database'

export type CreateFeeStructureDto = Awaited<ReturnType<typeof createFeeStructure>>
export type UpdateFeeStructureDto = Awaited<ReturnType<typeof updateFeeStructure>>
export type RemoveFeeStructureDto = Awaited<ReturnType<typeof removeFeeStructure>>
export type GetFeeStructuresDto = Awaited<ReturnType<typeof getFeeStructures>>
export type FindActiveFeeStructureDto = Awaited<ReturnType<typeof findActiveFeeStructure>>
export type FindApplicableFeeStructuresDto = Awaited<ReturnType<typeof findApplicableFeeStructures>>
