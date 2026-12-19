export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'
import type { PaymentAllocationInputData } from '@/services/payment/types'

export type RecordPaymentTransactionData = {
  provider: string
  providerRef: string
  amount: number
  payerPhone?: string | null
  receivedAt?: Date | string
  rawPayload?: Prisma.InputJsonValue
}

export type ReconcilePaymentTransactionData = {
  allocations: PaymentAllocationInputData[]
}
