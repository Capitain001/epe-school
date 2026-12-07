import { CACHE } from '@/cache/server/key'

export const TERM_GRAPH = {
  TERM_CREATED: (schoolId: string) => [CACHE.TERM(schoolId)],
  TERM_UPDATED: (schoolId: string, termId?: string) => [
    CACHE.TERM(schoolId),
    ...(termId ? [CACHE.TERM(schoolId, termId)] : []),
  ],
  TERM_DELETED: (schoolId: string, termId?: string) => [
    CACHE.TERM(schoolId),
    ...(termId ? [CACHE.TERM(schoolId, termId)] : []),
  ],
}
