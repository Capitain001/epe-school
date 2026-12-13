export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type AcademicYearRecordData = Pick<
  Prisma.AcademicYearUncheckedCreateInput,
  'name' | 'startDate' | 'endDate'
>

export type CreateAcademicYearData = Pick<
  Prisma.AcademicYearUncheckedCreateInput,
  'startDate' | 'endDate'
> & { suffix?: string }
