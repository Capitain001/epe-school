import { CACHE } from '@/cache/server/key'

export const SUBJECT_GRAPH = {
  SUBJECT_CREATED: (schoolId: string) => [CACHE.SUBJECT(schoolId)],
  SUBJECT_UPDATED: (schoolId: string, subjectId?: string) => [
    CACHE.SUBJECT(schoolId),
    ...(subjectId ? [CACHE.SUBJECT(schoolId, subjectId)] : []),
  ],
  SUBJECT_DELETED: (schoolId: string, subjectId?: string) => [
    CACHE.SUBJECT(schoolId),
    ...(subjectId ? [CACHE.SUBJECT(schoolId, subjectId)] : []),
  ],
}
