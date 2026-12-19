import { CACHE } from '@/cache/server/key'

export const SUBJECT_APPRECIATION_GRAPH = {
  SUBJECT_APPRECIATION_SAVED: (schoolId: string) => [CACHE.SUBJECT_APPRECIATION(schoolId)],
}
