import { CACHE } from '@/cache/server/key'

export const ANNOUNCEMENT_DELIVERY_GRAPH = {
  ANNOUNCEMENT_DELIVERY_READ: (schoolId: string) => [
    CACHE.ANNOUNCEMENT_DELIVERY(schoolId),
    CACHE.ANNOUNCEMENT(schoolId),
  ],
}
