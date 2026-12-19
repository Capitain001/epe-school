export * from './generated.types'

import type { PaymentMethod } from '@/generated/prisma/client'

export type PaymentAllocationInputData = {
  studentFeeId: string
  installmentId?: string | null
  amount: number
}

export type RecordPaymentData = {
  amount: number
  method: PaymentMethod
  reference?: string | null
  paidAt?: Date | string
  cashSessionId?: string | null
  allocations: PaymentAllocationInputData[]
}

export type CancelPaymentData = {
  cancelReason: string
}
