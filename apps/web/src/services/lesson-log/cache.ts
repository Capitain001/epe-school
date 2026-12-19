import { CACHE } from '@/cache/server/key'

export const LESSON_LOG_GRAPH = {
  LESSON_LOG_CREATED: (schoolId: string) => [CACHE.LESSON_LOG(schoolId)],
  LESSON_LOG_UPDATED: (schoolId: string, lessonLogId?: string) => [
    CACHE.LESSON_LOG(schoolId),
    ...(lessonLogId ? [CACHE.LESSON_LOG(schoolId, lessonLogId)] : []),
  ],
  LESSON_LOG_DELETED: (schoolId: string, lessonLogId?: string) => [
    CACHE.LESSON_LOG(schoolId),
    ...(lessonLogId ? [CACHE.LESSON_LOG(schoolId, lessonLogId)] : []),
  ],
}
