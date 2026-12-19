import { CACHE } from '@/cache/server/key'

export const FEE_STRUCTURE_GRAPH = {
  FEE_STRUCTURE_CREATED: (schoolId: string) => [CACHE.FEE_STRUCTURE(schoolId)],
  FEE_STRUCTURE_UPDATED: (schoolId: string, feeStructureId?: string) => [
    CACHE.FEE_STRUCTURE(schoolId),
    ...(feeStructureId ? [CACHE.FEE_STRUCTURE(schoolId, feeStructureId)] : []),
  ],
  FEE_STRUCTURE_REMOVED: (schoolId: string, feeStructureId?: string) => [
    CACHE.FEE_STRUCTURE(schoolId),
    ...(feeStructureId ? [CACHE.FEE_STRUCTURE(schoolId, feeStructureId)] : []),
  ],
}
