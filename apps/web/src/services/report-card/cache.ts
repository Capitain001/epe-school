import { CACHE } from '@/cache/server/key'

export const REPORT_CARD_GRAPH = {
  REPORT_CARD_PUBLISHED: (schoolId: string) => [CACHE.REPORT_CARD(schoolId)],
  REPORT_CARD_REVOKED: (schoolId: string, reportCardId?: string) => [
    CACHE.REPORT_CARD(schoolId),
    ...(reportCardId ? [CACHE.REPORT_CARD(schoolId, reportCardId)] : []),
  ],
}
