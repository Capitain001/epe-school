import { CACHE } from '@/cache/server/key'

export const CASH_SESSION_GRAPH = {
  CASH_SESSION_OPENED: (schoolId: string) => [CACHE.CASH_SESSION(schoolId)],
  CASH_SESSION_CLOSED: (schoolId: string, cashSessionId?: string) => [
    CACHE.CASH_SESSION(schoolId),
    ...(cashSessionId ? [CACHE.CASH_SESSION(schoolId, cashSessionId)] : []),
  ],
}
