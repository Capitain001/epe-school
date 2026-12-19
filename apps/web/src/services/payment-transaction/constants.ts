import type { PaymentTxStatus } from '@/generated/prisma/client'

export const PAYMENT_TX_STATUSES = [
  'RECEIVED',
  'MATCHED',
  'UNMATCHED',
  'REFUNDED',
] as const satisfies readonly PaymentTxStatus[]

export const PAYMENT_TX_STATUS_LABELS: Record<PaymentTxStatus, string> = {
  RECEIVED: 'Reçue',
  MATCHED: 'Rapprochée',
  UNMATCHED: 'Non identifiée',
  REFUNDED: 'Remboursée',
}
