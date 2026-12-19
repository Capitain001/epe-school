import { CACHE } from '@/cache/server/key'

export const SLOT_EXCEPTION_GRAPH = {
  SLOT_EXCEPTION_CREATED: (schoolId: string) => [CACHE.SLOT_EXCEPTION(schoolId)],
  SLOT_EXCEPTION_DELETED: (schoolId: string, exceptionId?: string) => [
    CACHE.SLOT_EXCEPTION(schoolId),
    ...(exceptionId ? [CACHE.SLOT_EXCEPTION(schoolId, exceptionId)] : []),
  ],
}
