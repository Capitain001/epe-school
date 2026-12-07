import { CACHE } from '@/cache/server/key'

export const SERIES_GRAPH = {
  SERIES_CREATED: (schoolId: string) => [CACHE.SERIES(schoolId)],
  SERIES_UPDATED: (schoolId: string, seriesId?: string) => [
    CACHE.SERIES(schoolId),
    ...(seriesId ? [CACHE.SERIES(schoolId, seriesId)] : []),
  ],
  SERIES_DELETED: (schoolId: string, seriesId?: string) => [
    CACHE.SERIES(schoolId),
    ...(seriesId ? [CACHE.SERIES(schoolId, seriesId)] : []),
  ],
}
