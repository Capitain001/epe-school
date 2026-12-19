import { CACHE } from '@/cache/server/key'

export const GRADING_SCALE_GRAPH = {
  GRADING_SCALE_CREATED: (schoolId: string) => [CACHE.GRADING_SCALE(schoolId)],
  GRADING_SCALE_UPDATED: (schoolId: string, scaleId?: string) => [
    CACHE.GRADING_SCALE(schoolId),
    ...(scaleId ? [CACHE.GRADING_SCALE(schoolId, scaleId)] : []),
  ],
  GRADING_SCALE_DELETED: (schoolId: string, scaleId?: string) => [
    CACHE.GRADING_SCALE(schoolId),
    ...(scaleId ? [CACHE.GRADING_SCALE(schoolId, scaleId)] : []),
  ],
}
