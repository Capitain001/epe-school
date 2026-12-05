export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateAcademicYearData = Pick<
  Prisma.AcademicYearUncheckedCreateInput,
  'name' | 'startDate' | 'endDate'
>
