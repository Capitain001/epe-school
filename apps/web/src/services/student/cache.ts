import { CACHE } from '@/cache/server/key'

export const STUDENT_GRAPH = {
  STUDENT_CREATED: (schoolId: string) => [CACHE.STUDENT(schoolId)],
  STUDENT_UPDATED: (schoolId: string, studentId?: string) => [
    CACHE.STUDENT(schoolId),
    ...(studentId ? [CACHE.STUDENT(schoolId, studentId)] : []),
  ],
  STUDENT_REMOVED: (schoolId: string, studentId?: string) => [
    CACHE.STUDENT(schoolId),
    ...(studentId ? [CACHE.STUDENT(schoolId, studentId)] : []),
  ],
}
