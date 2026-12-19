import { CACHE } from '@/cache/server/key'

export const IMPORT_BATCH_GRAPH = {
  IMPORT_BATCH_CREATED: (schoolId: string) => [CACHE.IMPORT_BATCH(schoolId)],
  IMPORT_BATCH_CANCELED: (schoolId: string, batchId?: string) => [
    CACHE.IMPORT_BATCH(schoolId),
    ...(batchId ? [CACHE.IMPORT_BATCH(schoolId, batchId)] : []),
  ],
  IMPORT_BATCH_APPLIED: (schoolId: string, batchId?: string) => [
    CACHE.IMPORT_BATCH(schoolId),
    ...(batchId ? [CACHE.IMPORT_BATCH(schoolId, batchId)] : []),
    CACHE.STUDENT(schoolId),
    CACHE.TEACHER(schoolId),
    CACHE.GUARDIAN(schoolId),
  ],
}
