import { CACHE } from '@/cache/server/key'

export const CLASSROOM_GRAPH = {
  CLASSROOM_CREATED: (schoolId: string) => [CACHE.CLASSROOM(schoolId)],
  CLASSROOM_UPDATED: (schoolId: string, classroomId?: string) => [
    CACHE.CLASSROOM(schoolId),
    ...(classroomId ? [CACHE.CLASSROOM(schoolId, classroomId)] : []),
  ],
  CLASSROOM_REMOVED: (schoolId: string, classroomId?: string) => [
    CACHE.CLASSROOM(schoolId),
    ...(classroomId ? [CACHE.CLASSROOM(schoolId, classroomId)] : []),
  ],
}
