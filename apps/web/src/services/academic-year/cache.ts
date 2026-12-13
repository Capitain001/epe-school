import { CACHE } from '@/cache/server/key'

export const ACADEMIC_YEAR_GRAPH = {
  ACADEMIC_YEAR_CREATED: (schoolId: string) => [CACHE.ACADEMIC_YEAR(schoolId)],
  ACADEMIC_YEAR_UPDATED: (schoolId: string) => [CACHE.ACADEMIC_YEAR(schoolId)],
  ACADEMIC_YEAR_CURRENT_SET: (schoolId: string) => [CACHE.ACADEMIC_YEAR(schoolId)],
}
