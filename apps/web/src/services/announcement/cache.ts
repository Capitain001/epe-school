import { CACHE } from '@/cache/server/key'

export const ANNOUNCEMENT_GRAPH = {
  ANNOUNCEMENT_CREATED: (schoolId: string) => [CACHE.ANNOUNCEMENT(schoolId)],
  ANNOUNCEMENT_PUBLISHED: (schoolId: string, announcementId?: string) => [
    CACHE.ANNOUNCEMENT(schoolId),
    ...(announcementId ? [CACHE.ANNOUNCEMENT(schoolId, announcementId)] : []),
    CACHE.ANNOUNCEMENT_DELIVERY(schoolId),
  ],
}
