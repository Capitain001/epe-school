import { CACHE } from '@/cache/server/key'

export const PAYMENT_GRAPH = {
  PAYMENT_RECORDED: (schoolId: string) => [
    CACHE.PAYMENT(schoolId),
    CACHE.PAYMENT_ALLOCATION(schoolId),
    CACHE.STUDENT_FEE(schoolId),
    CACHE.FEE_INSTALLMENT(schoolId),
    CACHE.CASH_SESSION(schoolId),
  ],
  PAYMENT_CANCELED: (schoolId: string, paymentId?: string) => [
    CACHE.PAYMENT(schoolId),
    ...(paymentId ? [CACHE.PAYMENT(schoolId, paymentId)] : []),
    CACHE.PAYMENT_ALLOCATION(schoolId),
    CACHE.STUDENT_FEE(schoolId),
    CACHE.FEE_INSTALLMENT(schoolId),
    CACHE.CASH_SESSION(schoolId),
  ],
}
