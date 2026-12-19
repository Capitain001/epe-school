export * from './generated.types'

import type { DiscountKind } from '@/generated/prisma/client'

export type CreateDiscountPolicyData = {
  name: string
  kind: DiscountKind
  value: number
}

export type UpdateDiscountPolicyData = Partial<CreateDiscountPolicyData>
