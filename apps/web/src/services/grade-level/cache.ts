import { CACHE } from '@/cache/server/key'

export const GRADE_LEVEL_GRAPH = {
  GRADE_LEVEL_CREATED: (schoolId: string) => [CACHE.GRADE_LEVEL(schoolId)],
  GRADE_LEVEL_UPDATED: (schoolId: string, gradeLevelId?: string) => [
    CACHE.GRADE_LEVEL(schoolId),
    ...(gradeLevelId ? [CACHE.GRADE_LEVEL(schoolId, gradeLevelId)] : []),
  ],
  GRADE_LEVEL_DELETED: (schoolId: string, gradeLevelId?: string) => [
    CACHE.GRADE_LEVEL(schoolId),
    ...(gradeLevelId ? [CACHE.GRADE_LEVEL(schoolId, gradeLevelId)] : []),
  ],
}
