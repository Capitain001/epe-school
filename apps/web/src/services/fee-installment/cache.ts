import { CACHE } from '@/cache/server/key'

export const FEE_INSTALLMENT_GRAPH = {
  FEE_INSTALLMENT_UPDATED: (schoolId: string) => [
    CACHE.FEE_INSTALLMENT(schoolId),
    CACHE.STUDENT_FEE(schoolId),
  ],
}
