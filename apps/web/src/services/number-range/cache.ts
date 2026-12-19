import { CACHE } from '@/cache/server/key'

export const NUMBER_RANGE_GRAPH = {
  NUMBER_RANGE_ISSUED: (schoolId: string) => [CACHE.NUMBER_RANGE(schoolId)],
  NUMBER_RANGE_CONSUMED: (schoolId: string) => [CACHE.NUMBER_RANGE(schoolId)],
}
