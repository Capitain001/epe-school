export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateGradingScaleData = Pick<
  Prisma.GradingScaleUncheckedCreateInput,
  'cycleId' | 'name' | 'maxScore' | 'passMark' | 'honors'
>
export type UpdateGradingScaleData = Partial<CreateGradingScaleData>
