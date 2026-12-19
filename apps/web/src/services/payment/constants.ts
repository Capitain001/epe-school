import type { PaymentMethod } from '@/generated/prisma/client'

export const PAYMENT_METHODS = [
  'CASH',
  'MOBILE_MONEY',
  'CARD',
  'BANK_TRANSFER',
] as const satisfies readonly PaymentMethod[]

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Espèces',
  MOBILE_MONEY: 'Mobile Money',
  CARD: 'Carte',
  BANK_TRANSFER: 'Virement bancaire',
}
