import { CACHE } from '@/cache/server/key'

export const STUDENT_INFO_GRAPH = {
  STUDENT_INFO_UPDATED: (schoolId: string, studentId?: string) => [
    CACHE.STUDENT_INFO(schoolId),
    ...(studentId ? [CACHE.STUDENT_INFO(schoolId, studentId)] : []),
    CACHE.STUDENT(schoolId),
    ...(studentId ? [CACHE.STUDENT(schoolId, studentId)] : []),
  ],
}
