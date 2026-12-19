export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateTimePeriodData = Pick<
  Prisma.TimePeriodUncheckedCreateInput,
  'label' | 'order' | 'startTime' | 'endTime' | 'isBreak'
>
export type UpdateTimePeriodData = Partial<CreateTimePeriodData>
