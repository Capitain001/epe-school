export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateSeriesData = Pick<
  Prisma.SeriesUncheckedCreateInput,
  'name' | 'description'
>
export type UpdateSeriesData = Partial<CreateSeriesData>
