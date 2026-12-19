import { CACHE } from '@/cache/server/key'

export const PAYMENT_ALLOCATION_GRAPH = {
  PAYMENT_ALLOCATION_TRANSFERRED: (schoolId: string) => [
    CACHE.PAYMENT_ALLOCATION(schoolId),
    CACHE.PAYMENT(schoolId),
    CACHE.STUDENT_FEE(schoolId),
    CACHE.FEE_INSTALLMENT(schoolId),
  ],
}
