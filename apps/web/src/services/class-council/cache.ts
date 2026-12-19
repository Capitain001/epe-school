import { CACHE } from '@/cache/server/key'

export const CLASS_COUNCIL_GRAPH = {
  CLASS_COUNCIL_CREATED: (schoolId: string) => [CACHE.CLASS_COUNCIL(schoolId)],
  CLASS_COUNCIL_UPDATED: (schoolId: string, councilId?: string) => [
    CACHE.CLASS_COUNCIL(schoolId),
    ...(councilId ? [CACHE.CLASS_COUNCIL(schoolId, councilId)] : []),
    CACHE.REPORT_CARD(schoolId),
  ],
}
