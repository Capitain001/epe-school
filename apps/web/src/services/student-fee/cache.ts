import { CACHE } from '@/cache/server/key'

export const STUDENT_FEE_GRAPH = {
  STUDENT_FEE_CREATED: (schoolId: string) => [CACHE.STUDENT_FEE(schoolId)],
  STUDENT_FEE_UPDATED: (schoolId: string, studentFeeId?: string) => [
    CACHE.STUDENT_FEE(schoolId),
    ...(studentFeeId ? [CACHE.STUDENT_FEE(schoolId, studentFeeId)] : []),
    CACHE.FEE_INSTALLMENT(schoolId),
  ],
}
