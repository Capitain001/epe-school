import { CACHE } from '@/cache/server/key'

export const CLASS_SUBJECT_GRAPH = {
  CLASS_SUBJECT_CREATED: (schoolId: string) => [CACHE.CLASS_SUBJECT(schoolId)],
  CLASS_SUBJECT_UPDATED: (schoolId: string, classSubjectId?: string) => [
    CACHE.CLASS_SUBJECT(schoolId),
    ...(classSubjectId ? [CACHE.CLASS_SUBJECT(schoolId, classSubjectId)] : []),
  ],
  CLASS_SUBJECT_DELETED: (schoolId: string, classSubjectId?: string) => [
    CACHE.CLASS_SUBJECT(schoolId),
    ...(classSubjectId ? [CACHE.CLASS_SUBJECT(schoolId, classSubjectId)] : []),
  ],
}
