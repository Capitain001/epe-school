import { CACHE } from '@/cache/server/key'

export const TIME_PERIOD_GRAPH = {
  TIME_PERIOD_CREATED: (schoolId: string) => [CACHE.TIME_PERIOD(schoolId)],
  TIME_PERIOD_UPDATED: (schoolId: string, timePeriodId?: string) => [
    CACHE.TIME_PERIOD(schoolId),
    ...(timePeriodId ? [CACHE.TIME_PERIOD(schoolId, timePeriodId)] : []),
    CACHE.TIMETABLE_SLOT(schoolId),
  ],
  TIME_PERIOD_DELETED: (schoolId: string, timePeriodId?: string) => [
    CACHE.TIME_PERIOD(schoolId),
    ...(timePeriodId ? [CACHE.TIME_PERIOD(schoolId, timePeriodId)] : []),
  ],
}
