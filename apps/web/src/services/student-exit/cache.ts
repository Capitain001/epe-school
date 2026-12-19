import { CACHE } from '@/cache/server/key'

export const STUDENT_EXIT_GRAPH = {
  STUDENT_EXIT_RECORDED: (schoolId: string, studentId?: string) => [
    CACHE.STUDENT_EXIT(schoolId),
    CACHE.STUDENT(schoolId),
    ...(studentId ? [CACHE.STUDENT(schoolId, studentId)] : []),
    CACHE.ENROLLMENT(schoolId),
    CACHE.CLASSROOM(schoolId),
  ],
}
