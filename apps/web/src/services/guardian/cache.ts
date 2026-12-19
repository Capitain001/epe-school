import { CACHE } from '@/cache/server/key'

export const GUARDIAN_GRAPH = {
  GUARDIAN_CREATED: (schoolId: string) => [
    CACHE.GUARDIAN(schoolId),
    CACHE.GUARDIAN_STUDENT(schoolId),
    CACHE.STUDENT(schoolId),
  ],
  GUARDIAN_UPDATED: (schoolId: string, guardianId?: string) => [
    CACHE.GUARDIAN(schoolId),
    ...(guardianId ? [CACHE.GUARDIAN(schoolId, guardianId)] : []),
    CACHE.GUARDIAN_STUDENT(schoolId),
  ],
}
