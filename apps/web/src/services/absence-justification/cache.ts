import { CACHE } from '@/cache/server/key'

export const ABSENCE_JUSTIFICATION_GRAPH = {
  ABSENCE_JUSTIFICATION_CREATED: (schoolId: string) => [CACHE.ABSENCE_JUSTIFICATION(schoolId)],
  ABSENCE_JUSTIFICATION_REVIEWED: (schoolId: string, justificationId?: string) => [
    CACHE.ABSENCE_JUSTIFICATION(schoolId),
    ...(justificationId ? [CACHE.ABSENCE_JUSTIFICATION(schoolId, justificationId)] : []),
    CACHE.ATTENDANCE(schoolId),
  ],
}
