import { CACHE } from '@/cache/server/key'

export const TEACHER_GRAPH = {
  TEACHER_CREATED: (schoolId: string) => [CACHE.TEACHER(schoolId)],
  TEACHER_UPDATED: (schoolId: string, teacherId?: string) => [
    CACHE.TEACHER(schoolId),
    ...(teacherId ? [CACHE.TEACHER(schoolId, teacherId)] : []),
  ],
  TEACHER_REMOVED: (schoolId: string, teacherId?: string) => [
    CACHE.TEACHER(schoolId),
    ...(teacherId ? [CACHE.TEACHER(schoolId, teacherId)] : []),
  ],
}
