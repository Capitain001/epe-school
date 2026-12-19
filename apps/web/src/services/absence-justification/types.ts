export * from './generated.types'

import type { Prisma } from '@/generated/prisma/client'

export type CreateAbsenceJustificationData = Pick<
  Prisma.AbsenceJustificationUncheckedCreateInput,
  'enrollmentId' | 'fromDate' | 'toDate' | 'reason'
>

export type ReviewAbsenceJustificationData = {
  decision: 'APPROVED' | 'REJECTED'
  reviewNote?: string | null
}
