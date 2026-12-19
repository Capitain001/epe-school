import { CACHE } from '@/cache/server/key'

export const EVALUATION_GRAPH = {
  EVALUATION_CREATED: (schoolId: string) => [CACHE.EVALUATION(schoolId)],
  EVALUATION_UPDATED: (schoolId: string, evaluationId?: string) => [
    CACHE.EVALUATION(schoolId),
    ...(evaluationId ? [CACHE.EVALUATION(schoolId, evaluationId)] : []),
    CACHE.GRADE(schoolId),
  ],
  EVALUATION_REMOVED: (schoolId: string, evaluationId?: string) => [
    CACHE.EVALUATION(schoolId),
    ...(evaluationId ? [CACHE.EVALUATION(schoolId, evaluationId)] : []),
    CACHE.GRADE(schoolId),
  ],
}
