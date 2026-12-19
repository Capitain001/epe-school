import { CACHE } from '@/cache/server/key'

export const DISCIPLINE_SANCTION_GRAPH = {
  DISCIPLINE_SANCTION_CREATED: (schoolId: string) => [
    CACHE.DISCIPLINE_SANCTION(schoolId),
    CACHE.DISCIPLINE_INCIDENT(schoolId),
  ],
  DISCIPLINE_SANCTION_UPDATED: (schoolId: string, sanctionId?: string) => [
    CACHE.DISCIPLINE_SANCTION(schoolId),
    ...(sanctionId ? [CACHE.DISCIPLINE_SANCTION(schoolId, sanctionId)] : []),
    CACHE.DISCIPLINE_INCIDENT(schoolId),
  ],
}
