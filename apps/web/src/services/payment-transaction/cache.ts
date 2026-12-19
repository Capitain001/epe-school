import { CACHE } from '@/cache/server/key'

export const PAYMENT_TRANSACTION_GRAPH = {
  PAYMENT_TRANSACTION_RECORDED: (schoolId: string) => [CACHE.PAYMENT_TRANSACTION(schoolId)],
  PAYMENT_TRANSACTION_RECONCILED: (schoolId: string, txId?: string) => [
    CACHE.PAYMENT_TRANSACTION(schoolId),
    ...(txId ? [CACHE.PAYMENT_TRANSACTION(schoolId, txId)] : []),
    CACHE.PAYMENT(schoolId),
    CACHE.PAYMENT_ALLOCATION(schoolId),
    CACHE.STUDENT_FEE(schoolId),
    CACHE.FEE_INSTALLMENT(schoolId),
  ],
}
