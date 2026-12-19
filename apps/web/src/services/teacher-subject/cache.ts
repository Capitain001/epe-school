import { CACHE } from '@/cache/server/key'

export const TEACHER_SUBJECT_GRAPH = {
  TEACHER_SUBJECT_CREATED: (schoolId: string) => [
    CACHE.TEACHER_SUBJECT(schoolId),
    CACHE.TEACHER(schoolId),
  ],
  TEACHER_SUBJECT_DELETED: (schoolId: string, teacherSubjectId?: string) => [
    CACHE.TEACHER_SUBJECT(schoolId),
    ...(teacherSubjectId ? [CACHE.TEACHER_SUBJECT(schoolId, teacherSubjectId)] : []),
    CACHE.TEACHER(schoolId),
  ],
}
