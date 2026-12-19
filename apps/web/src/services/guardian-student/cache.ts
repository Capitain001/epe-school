import { CACHE } from '@/cache/server/key'

export const GUARDIAN_STUDENT_GRAPH = {
  GUARDIAN_STUDENT_CREATED: (schoolId: string) => [
    CACHE.GUARDIAN_STUDENT(schoolId),
    CACHE.GUARDIAN(schoolId),
    CACHE.STUDENT(schoolId),
  ],
  GUARDIAN_STUDENT_UPDATED: (schoolId: string, guardianStudentId?: string) => [
    CACHE.GUARDIAN_STUDENT(schoolId),
    ...(guardianStudentId ? [CACHE.GUARDIAN_STUDENT(schoolId, guardianStudentId)] : []),
    CACHE.GUARDIAN(schoolId),
    CACHE.STUDENT(schoolId),
  ],
  GUARDIAN_STUDENT_DELETED: (schoolId: string, guardianStudentId?: string) => [
    CACHE.GUARDIAN_STUDENT(schoolId),
    ...(guardianStudentId ? [CACHE.GUARDIAN_STUDENT(schoolId, guardianStudentId)] : []),
    CACHE.GUARDIAN(schoolId),
    CACHE.STUDENT(schoolId),
  ],
}
