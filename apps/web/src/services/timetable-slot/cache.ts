import { CACHE } from '@/cache/server/key'

// Les pointages et la feuille d'appel de l'enseignant lisent les créneaux : même invalidation.
export const TIMETABLE_SLOT_GRAPH = {
  TIMETABLE_SLOT_CREATED: (schoolId: string) => [CACHE.TIMETABLE_SLOT(schoolId)],
  TIMETABLE_SLOT_UPDATED: (schoolId: string, slotId?: string) => [
    CACHE.TIMETABLE_SLOT(schoolId),
    ...(slotId ? [CACHE.TIMETABLE_SLOT(schoolId, slotId)] : []),
  ],
  TIMETABLE_SLOT_REMOVED: (schoolId: string, slotId?: string) => [
    CACHE.TIMETABLE_SLOT(schoolId),
    ...(slotId ? [CACHE.TIMETABLE_SLOT(schoolId, slotId)] : []),
  ],
}
