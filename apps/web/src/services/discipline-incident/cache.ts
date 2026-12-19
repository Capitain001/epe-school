import { CACHE } from '@/cache/server/key'

export const DISCIPLINE_INCIDENT_GRAPH = {
  DISCIPLINE_INCIDENT_CREATED: (schoolId: string) => [CACHE.DISCIPLINE_INCIDENT(schoolId)],
  DISCIPLINE_INCIDENT_REMOVED: (schoolId: string, incidentId?: string) => [
    CACHE.DISCIPLINE_INCIDENT(schoolId),
    ...(incidentId ? [CACHE.DISCIPLINE_INCIDENT(schoolId, incidentId)] : []),
    CACHE.DISCIPLINE_SANCTION(schoolId),
  ],
}
