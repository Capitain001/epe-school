import { CACHE } from '@/cache/server/key'

export const COUNCIL_DECISION_GRAPH = {
  COUNCIL_DECISION_SAVED: (schoolId: string) => [
    CACHE.COUNCIL_DECISION(schoolId),
    CACHE.CLASS_COUNCIL(schoolId),
  ],
}
