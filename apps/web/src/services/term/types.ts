export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateTermData = Pick<
  Prisma.TermUncheckedCreateInput,
  | 'academicYearId'
  | 'name'
  | 'startDate'
  | 'endDate'
>
export type UpdateTermData = Partial<Omit<CreateTermData, 'academicYearId'>>
