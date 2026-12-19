import type { DiscountKind } from '@/generated/prisma/client'

export const DISCOUNT_KINDS = ['PERCENT', 'FIXED'] as const satisfies readonly DiscountKind[]

export const DISCOUNT_KIND_LABELS: Record<DiscountKind, string> = {
  PERCENT: 'Pourcentage (%)',
  FIXED: 'Montant fixe',
}
