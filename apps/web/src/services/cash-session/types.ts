import type { CashSession } from '@/generated/prisma/client'

export type CashSessionRecord = CashSession

export type OpenCashSessionData = {
  initialBalance: number
  notes?: string
}

export type CloseCashSessionData = {
  finalActualBalance: number
  notes?: string
}

export * from './generated.types'
