import { CACHE } from '@/cache/server/key'

export const DISCOUNT_POLICY_GRAPH = {
  DISCOUNT_POLICY_CREATED: (schoolId: string) => [CACHE.DISCOUNT_POLICY(schoolId)],
  DISCOUNT_POLICY_UPDATED: (schoolId: string, policyId?: string) => [
    CACHE.DISCOUNT_POLICY(schoolId),
    ...(policyId ? [CACHE.DISCOUNT_POLICY(schoolId, policyId)] : []),
  ],
  DISCOUNT_POLICY_REMOVED: (schoolId: string, policyId?: string) => [
    CACHE.DISCOUNT_POLICY(schoolId),
    ...(policyId ? [CACHE.DISCOUNT_POLICY(schoolId, policyId)] : []),
  ],
}
