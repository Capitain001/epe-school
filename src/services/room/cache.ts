import { CACHE } from '@/cache/server/key'

export const ROOM_GRAPH = {
  ROOM_CREATED: (schoolId: string) => [CACHE.ROOM(schoolId)],
  ROOM_UPDATED: (schoolId: string, roomId?: string) => [
    CACHE.ROOM(schoolId),
    ...(roomId ? [CACHE.ROOM(schoolId, roomId)] : []),
  ],
  ROOM_DELETED: (schoolId: string, roomId?: string) => [
    CACHE.ROOM(schoolId),
    ...(roomId ? [CACHE.ROOM(schoolId, roomId)] : []),
  ],
}
