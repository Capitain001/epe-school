import { CACHE } from '@/cache/server/key'

export const GRADE_GRAPH = {
  GRADE_SAVED: (schoolId: string) => [
    CACHE.GRADE(schoolId),
    CACHE.EVALUATION(schoolId),
  ],
}
