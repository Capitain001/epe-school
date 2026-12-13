import { CACHE } from '@/cache/server/key'

export const CYCLE_GRAPH = {
  CYCLE_CREATED: (schoolId: string) => [CACHE.CYCLE(schoolId)],
  CYCLE_UPDATED: (schoolId: string, cycleId?: string) => [
    CACHE.CYCLE(schoolId),
    ...(cycleId ? [CACHE.CYCLE(schoolId, cycleId)] : []),
  ],
  CYCLE_DELETED: (schoolId: string, cycleId?: string) => [
    CACHE.CYCLE(schoolId),
    ...(cycleId ? [CACHE.CYCLE(schoolId, cycleId)] : []),
  ],
}
