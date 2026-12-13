export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateGradeLevelData = Pick<
  Prisma.GradeLevelUncheckedCreateInput,
  'cycleId' | 'name' | 'order'
>
export type UpdateGradeLevelData = Partial<CreateGradeLevelData>
