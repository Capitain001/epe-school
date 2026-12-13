export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateCycleData = Pick<
  Prisma.CycleUncheckedCreateInput,
  'name' | 'order'
>
export type UpdateCycleData = Partial<CreateCycleData>
